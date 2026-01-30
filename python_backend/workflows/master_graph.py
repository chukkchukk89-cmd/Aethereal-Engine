from typing import TypedDict, Optional, Dict, Literal
from langgraph.graph import StateGraph, END
import asyncio
import time

from core.schemas import SymphonyScore, SwarmConsensusReport, SynthesisHypothesis, ChallengeLog, AgentMessage
from core.historian import archivist
from core.broadcaster import broadcaster
from core.controller import controller

# Import Sub-Graphs
from workflows.swarm_graph import swarm_workflow
from workflows.collider_graph import collider_workflow
from workflows.adversary_graph import adversary_workflow

class MasterState(TypedDict):
    score: SymphonyScore
    swarm_report: Optional[SwarmConsensusReport]
    hypothesis: Optional[SynthesisHypothesis]
    challenge_log: Optional[ChallengeLog]
    loop_count: int # For recursive self-improvement

def emit_graph_update(session_id: str, node: str, status: str):
    broadcaster.broadcast_sync(session_id=str(session_id), type="graph", data={"node": node, "status": status})

async def swarm_node(state: MasterState) -> Dict:
    session_id = str(state['score'].id)
    await controller.wait_if_paused(session_id)
    emit_graph_update(session_id, "SWARM", "active")
    
    swarm_input = {"score": state['score'], "messages": [], "report": None}
    result = await swarm_workflow.ainvoke(swarm_input)
    
    emit_graph_update(session_id, "SWARM", "success")
    return {"swarm_report": result.get("report"), "loop_count": state.get('loop_count', 0)}

async def collider_node(state: MasterState) -> Dict:
    session_id = str(state['score'].id)
    await controller.wait_if_paused(session_id)
    emit_graph_update(session_id, "COLLIDER", "active")
    
    # Check if we are in a feedback loop
    challenge_log = state.get('challenge_log')
    loop_count = state.get('loop_count', 0)
    
    friction_point = state['score'].user_intent.prompt
    
    if challenge_log and loop_count > 0:
        # FEEDBACK INJECTION: Modify the friction point to include the critiques
        critiques = challenge_log.empirical_challenges + challenge_log.ethical_challenges
        friction_point += f"\n\nCRITICAL FEEDBACK FROM PREVIOUS ITERATION:\n" + "\n".join(critiques[:3])
        
        # Broadcast that we are improving
        loop_msg = AgentMessage(
            sender="conductor", 
            content=f"RECURSION DETECTED: Feeding {len(critiques)} critiques back into the synthesis engine. Iteration {loop_count}.", 
            message_type="thought"
        )
        archivist.add_message(state['score'].id, loop_msg)

    elif state.get('swarm_report') and state['swarm_report'].friction_points:
        friction_point = state['swarm_report'].friction_points[0]

    collider_input = {"score": state['score'], "friction_point": friction_point, "anchor_view": None, "fracture_view": None, "hypothesis": None}
    result = await collider_workflow.ainvoke(collider_input)
    
    emit_graph_update(session_id, "COLLIDER", "success")
    return {"hypothesis": result.get("hypothesis")}

async def brass_node(state: MasterState) -> Dict:
    session_id = str(state['score'].id)
    await controller.wait_if_paused(session_id)
    emit_graph_update(session_id, "BRASS", "active")
    
    hypothesis = state.get('hypothesis')
    if not hypothesis:
        from core.schemas import SynthesisHypothesis
        facts = state['swarm_report'].base_facts if state.get('swarm_report') else []
        hypothesis = SynthesisHypothesis(core_idea=f"Consensus Result: {state['score'].intent}", supporting_arguments=facts[:3], metaphor_basis="Logical Core")

    adversary_input = {"score": state['score'], "hypothesis": hypothesis, "messages": [], "challenge_log": None}
    result = await adversary_workflow.ainvoke(adversary_input)
    
    challenge_log = result.get("challenge_log")
    
    # Calculate Severity (Simple heuristic: length of critique list)
    severity = 0
    if challenge_log:
        severity = len(challenge_log.empirical_challenges) + len(challenge_log.ethical_challenges) + len(challenge_log.pragmatic_challenges)
    
    # Only polish and finalize if we are NOT looping back
    # But wait, we decide to loop in the router. 
    # Let's generate the artifact anyway, but maybe mark it as "Draft" if severity is high?    
    return {"challenge_log": challenge_log} # Defer synthesis to the router or a separate node?    
async def guild_node(state: MasterState) -> Dict:
    """
    Final polishing node. Only reached if we are done looping.
    """
    hypothesis = state.get('hypothesis')
    challenge_log = state.get('challenge_log')
    
    raw_synthesis = f"CORE HYPOTHESIS: {hypothesis.core_idea}\n\nMETAPHOR: {hypothesis.metaphor_basis}\n\n"
    if challenge_log:
        raw_synthesis += f"AUDIT LOG: {challenge_log.model_dump_json()}"
    
    polish_instruction = "Take this raw synthesis and audit log. Create a professional, structured, and evocative 'Symphony Report' in Markdown. Focus on clarity and the synthesis of the novel idea."
    
    from agents.percussion.guild import guild
    artifact_text = await guild.refine(raw_synthesis, polish_instruction)
    
    final_msg = AgentMessage(sender="conductor_guild", content=artifact_text, message_type="synthesis", timestamp=time.time())
    archivist.add_message(state['score'].id, final_msg)
    
    return {}

def route_after_start(state: MasterState) -> Literal["swarm", "collider"]:
    session_id = str(state['score'].id)
    if controller.check_force_synthesis(session_id): return "collider"
    return "collider" if state['score'].recommended_mode == "COLLIDER" else "swarm"

def route_after_swarm(state: MasterState) -> Literal["collider", "brass"]:
    session_id = str(state['score'].id)
    if controller.check_force_synthesis(session_id): return "collider"
    return "brass" if state['score'].recommended_mode == "SWARM" else "collider"

def route_after_brass(state: MasterState) -> Literal["collider", "guild"]:
    """
    The Ouroboros Router.
    """
    challenge_log = state.get('challenge_log')
    loop_count = state.get('loop_count', 0)
    
    # Severity check
    severity = 0
    if challenge_log:
        severity = len(challenge_log.empirical_challenges) + len(challenge_log.ethical_challenges)

    # Threshold: If > 3 challenges and we haven't looped twice yet
    if severity > 3 and loop_count < 2:
        return "collider"
    
    return "guild"

def increment_loop(state: MasterState) -> Dict:
    return {"loop_count": state.get("loop_count", 0) + 1}

def build_master_graph():
    workflow = StateGraph(MasterState)
    workflow.add_node("swarm", swarm_node)
    workflow.add_node("collider", collider_node)
    workflow.add_node("brass", brass_node)
    workflow.add_node("guild", guild_node) # New dedicated node
    workflow.add_node("loop_increment", increment_loop) # Helper
    
    workflow.add_node("start_router", lambda x: {})
    workflow.set_entry_point("start_router")
    
    workflow.add_conditional_edges("start_router", route_after_start, {"swarm": "swarm", "collider": "collider"})
    workflow.add_conditional_edges("swarm", route_after_swarm, {"collider": "collider", "brass": "brass"})
    
    # Main Loop
    workflow.add_edge("collider", "brass")
    
    # The Decision
    workflow.add_conditional_edges("brass", route_after_brass, {
        "collider": "loop_increment", # Go via incrementor
        "guild": "guild"
    })
    
    workflow.add_edge("loop_increment", "collider")
    workflow.add_edge("guild", END)
    
    return workflow.compile()

master_workflow = build_master_graph()
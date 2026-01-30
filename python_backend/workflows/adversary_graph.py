import operator
from typing import Annotated, List, TypedDict, Optional, Dict
from langgraph.graph import StateGraph, END

from core.schemas import SymphonyScore, SynthesisHypothesis, AgentMessage, ChallengeLog
from core.historian import archivist
from agents.brass.empiricist import empiricist
from agents.brass.pragmatist import pragmatist
from agents.brass.ethicist import ethicist

# --- 1. State Definition ---

class AdversaryState(TypedDict):
    """
    Working memory for the Brass Section.
    """
    score: SymphonyScore
    hypothesis: SynthesisHypothesis
    # Collects critiques from all 3 agents
    messages: Annotated[List[AgentMessage], operator.add]
    challenge_log: Optional[ChallengeLog]

# --- 2. Nodes ---

async def empiricist_node(state: AdversaryState) -> Dict:
    """Executes the Empiricist with Weighted Prompts."""
    agent_config = next((a for a in state['score'].agents if a.role == "Trumpet (The Empiricist)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else None
    preferred_model = agent_config.model if agent_config else None

    msg = await empiricist.critique(state['hypothesis'], weighted_system_prompt=system_prompt, model=preferred_model)
    archivist.add_message(state['score'].id, msg)
    return {"messages": [msg]}

async def pragmatist_node(state: AdversaryState) -> Dict:
    """Executes the Pragmatist with Weighted Prompts."""
    # Note: Pragmatist might use a general Brass profile if not explicitly in defaults
    agent_config = next((a for a in state['score'].agents if "Pragmatist" in a.role), None)
    system_prompt = agent_config.systemPrompt if agent_config else "Pragmatic Audit"
    preferred_model = agent_config.model if agent_config else None

    msg = await pragmatist.critique(state['hypothesis'], weighted_system_prompt=system_prompt, model=preferred_model)
    archivist.add_message(state['score'].id, msg)
    return {"messages": [msg]}

async def ethicist_node(state: AdversaryState) -> Dict:
    """Executes the Ethicist with Weighted Prompts."""
    agent_config = next((a for a in state['score'].agents if a.role == "Tuba (The Ethicist)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else None
    preferred_model = agent_config.model if agent_config else None

    msg = await ethicist.critique(state['hypothesis'], weighted_system_prompt=system_prompt, model=preferred_model)
    archivist.add_message(state['score'].id, msg)
    return {"messages": [msg]}

async def compile_challenges_node(state: AdversaryState) -> Dict:
    """
    Aggregates the raw messages into a structured ChallengeLog.
    In a full impl, an LLM would structure this. Here we map manually for speed/robustness.
    """
    messages = state['messages']
    
    # Simple mapping based on sender
    emp_critiques = [m.content for m in messages if "empiricist" in m.sender]
    prag_critiques = [m.content for m in messages if "pragmatist" in m.sender]
    eth_critiques = [m.content for m in messages if "ethicist" in m.sender]
    
    log = ChallengeLog(
        empirical_challenges=emp_critiques,
        pragmatic_challenges=prag_critiques,
        ethical_challenges=eth_critiques
    )
    
    # Persist the log to the Archivist state
    # (Note: Archivist.set_challenge_log isn't exposed in the singleton wrapper yet, 
    # but the messages are already stored. We could add a structured storage method later.)
    
    return {"challenge_log": log}

# --- 3. Graph Construction ---

def build_adversary_graph():
    workflow = StateGraph(AdversaryState)
    
    # Add Nodes
    workflow.add_node("empiricist", empiricist_node)
    workflow.add_node("pragmatist", pragmatist_node)
    workflow.add_node("ethicist", ethicist_node)
    workflow.add_node("compiler", compile_challenges_node)
    
    # Topology: Fork -> Join
    
    workflow.add_node("start", lambda x: {})
    workflow.set_entry_point("start")
    
    # Fan out
    workflow.add_edge("start", "empiricist")
    workflow.add_edge("start", "pragmatist")
    workflow.add_edge("start", "ethicist")
    
    # Fan in
    workflow.add_edge("empiricist", "compiler")
    workflow.add_edge("pragmatist", "compiler")
    workflow.add_edge("ethicist", "compiler")
    
    # End
    workflow.add_edge("compiler", END)
    
    return workflow.compile()

adversary_workflow = build_adversary_graph()

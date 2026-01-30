from typing import TypedDict, Optional, Dict
from langgraph.graph import StateGraph, END

from core.schemas import SymphonyScore, SynthesisHypothesis
from core.historian import archivist
from agents.winds.anchor import anchor
from agents.winds.fracture import fracture
from agents.winds.alchemist import alchemist

# --- 1. State Definition ---

class ColliderState(TypedDict):
    """
    Working memory for the Wind Section.
    """
    score: SymphonyScore
    friction_point: str  # The specific topic being debated
    anchor_view: Optional[str]
    fracture_view: Optional[str]
    hypothesis: Optional[SynthesisHypothesis]

# --- 2. Nodes ---

async def anchor_node(state: ColliderState) -> Dict:
    """Executes the Anchor Agent with Weighted Prompts."""
    topic = state['friction_point']
    
    agent_config = next((a for a in state['score'].agents if a.role == "Oboe (The Anchor)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else None
    preferred_model = agent_config.model if agent_config else None

    message = await anchor.debate(topic, weighted_system_prompt=system_prompt, model=preferred_model)
    archivist.add_message(state['score'].id, message)
    return {"anchor_view": message.content}

async def fracture_node(state: ColliderState) -> Dict:
    """Executes the Fracture Agent with Weighted Prompts."""
    topic = state['friction_point']
    
    agent_config = next((a for a in state['score'].agents if a.role == "Clarinet (The Fracture)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else None
    preferred_model = agent_config.model if agent_config else None

    message = await fracture.debate(topic, weighted_system_prompt=system_prompt, model=preferred_model)
    archivist.add_message(state['score'].id, message)
    return {"fracture_view": message.content}

async def alchemist_node(state: ColliderState) -> Dict:
    """Executes the Alchemist with Weighted Prompts."""
    topic = state['friction_point']
    anchor_view = state['anchor_view']
    fracture_view = state['fracture_view']
    
    agent_config = next((a for a in state['score'].agents if a.role == "Flute (The Alchemist)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else None
    preferred_model = agent_config.model if agent_config else None

    hypothesis = await alchemist.synthesize(topic, anchor_view, fracture_view, weighted_system_prompt=system_prompt, model=preferred_model)
    
    # Log the synthesis as a special message type
    from core.schemas import AgentMessage
    import time
    
    msg = AgentMessage(
        sender="winds_alchemist",
        content=f"SYNTHESIS: {hypothesis.core_idea}\nMETAPHOR: {hypothesis.metaphor_basis}",
        message_type="synthesis",
        timestamp=time.time()
    )
    archivist.add_message(state['score'].id, msg)
    
    return {"hypothesis": hypothesis}

# --- 3. Graph Construction ---

def build_collider_graph():
    workflow = StateGraph(ColliderState)
    
    # Add Nodes
    workflow.add_node("anchor", anchor_node)
    workflow.add_node("fracture", fracture_node)
    workflow.add_node("alchemist", alchemist_node)
    
    # Topology: Fork -> Join
    
    # Start -> Fan out to Anchor & Fracture
    workflow.add_node("start", lambda x: {})
    workflow.set_entry_point("start")
    
    workflow.add_edge("start", "anchor")
    workflow.add_edge("start", "fracture")
    
    # Wait for both to finish before Alchemist
    workflow.add_edge("anchor", "alchemist")
    workflow.add_edge("fracture", "alchemist")
    
    # End
    workflow.add_edge("alchemist", END)
    
    return workflow.compile()

collider_workflow = build_collider_graph()

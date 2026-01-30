
import operator
from typing import Annotated, List, TypedDict, Optional, Dict
from langgraph.graph import StateGraph, END

from core.schemas import SymphonyScore, AgentMessage, SwarmConsensusReport
from core.llm_gateway import gateway
from core.historian import archivist
from core.librarian import librarian
from agents.swarm.pedant import pedant

# --- 1. State Definition ---

class SwarmState(TypedDict):
    """
    The working memory of the Swarm Section workflow.
    """
    score: SymphonyScore
    # 'operator.add' tells LangGraph to merge lists from parallel branches
    messages: Annotated[List[AgentMessage], operator.add] 
    report: Optional[SwarmConsensusReport]

# --- 2. Nodes ---

async def pedant_node(state: SwarmState) -> Dict:
    """
    Executes the Pedant Agent (First Violin) for logical analysis.
    Uses WEIGHTED SYSTEM PROMPTS from the score.
    """
    prompt = state['score'].user_intent.prompt
    score_id = state['score'].id
    
    # 1. Retrieve the WEIGHTED Config
    agent_config = next((a for a in state['score'].agents if a.role == "First Violin (Logic)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else "Logic Agent"
    preferred_model = agent_config.model if agent_config else None

    # 2. Retrieve Chat History Context
    db_history = archivist.get_session_context(score_id, limit=5)
    
    # 3. Retrieve Document Context (RAG)
    doc_context_list = librarian.query_context(prompt)
    if doc_context_list:
        rag_text = "\n---\nRELEVANT KNOWLEDGE BASE:\n" + "\n".join(doc_context_list) + "\n---\n"
        db_history.append(AgentMessage(sender="librarian", content=rag_text, message_type="fact"))
    
    # 4. Analyze with WEIGHTED System Prompt
    response = await pedant.analyze(
        prompt_fragment=prompt, 
        context=db_history,
        weighted_system_prompt=system_prompt, # NEW
        model=preferred_model
    )
    return {"messages": [response]}

async def cello_node(state: SwarmState) -> Dict:
    """
    Executes the Cello Agent (Fact Base).
    Uses WEIGHTED SYSTEM PROMPTS from the score.
    """
    import time
    prompt = state['score'].user_intent.prompt
    
    # 1. Retrieve the WEIGHTED Config
    agent_config = next((a for a in state['score'].agents if a.role == "Cello (Fact-Base)"), None)
    system_prompt = agent_config.systemPrompt if agent_config else "Fact-Check Agent"
    preferred_model = agent_config.model if agent_config else None

    # 2. Retrieve Knowledge
    doc_hits = librarian.query_context(prompt)
    context_str = "\n".join(doc_hits) if doc_hits else "No internal documents found."
    
    user_prompt = f"USER INTENT: {prompt}\n\nKNOWLEDGE BASE: {context_str}\n\nTASK: Fact-check feasibility."
    
    # Use the weighted prompt from the conductor
    response_text = await gateway.generate(
        system_instruction=system_prompt, # WEIGHTED
        prompt=user_prompt, 
        preferred_model_persona=preferred_model
    )
    
    msg = AgentMessage(sender="swarm_cello", content=response_text, message_type="fact", timestamp=time.time())
    return {"messages": [msg]}

from utils import extract_json

async def compile_consensus_node(state: SwarmState) -> Dict:
    """
    Aggregates outputs, persists history, stores facts, and generates Consensus.
    """
    messages = state['messages']
    prompt = state['score'].user_intent.prompt
    session_id = state['score'].id
    
    # --- PERSISTENCE LAYER ---
    # Save the raw outputs from the Swarm agents into the database
    for msg in messages:
        archivist.add_message(session_id, msg)
    
    # Format inputs for the LLM
    agent_outputs = "\n\n".join([f"AGENT ({m.sender}): {m.content}" for m in messages])
    
    system_prompt = """
    You are the SWARM CONDUCTOR. Your job is to synthesize the outputs of multiple analytical agents 
    (Logic, Fact-Checkers, etc.) into a cohesive Consensus Report.
    Identify facts that are agreed upon, and highlight any points of friction or disagreement.
    """
    
    user_prompt = f"""
    ORIGINAL PROMPT: "{prompt}"
    
    AGENT OUTPUTS:
    {agent_outputs}
    
    INSTRUCTIONS:
    Generate a JSON-compatible summary with:
    1. List of base facts agreed upon.
    2. List of friction points (logical flaws or contradictions).
    3. A brief summary of each agent's contribution.
    """
    
    # The Conductor usually runs on the Guild/Syntactic profile (Mixtral or Gemini)
    raw_response = await gateway.generate(system_prompt, user_prompt, preferred_model="gemini-2.0-flash-exp")
    
    try:
        data = extract_json(raw_response)
        report = SwarmConsensusReport(**data)
    except Exception:
        # Fallback if LLM output is messy
        report = SwarmConsensusReport(
            base_facts=["LLM Output was unstructured", raw_response[:100]],
            friction_points=["Formatting Error"],
            agent_contributions={"CONDUCTOR": raw_response}
        )
    
    # --- FACT EXTRACTION & STORAGE ---
    # Store the agreed-upon facts into the decaying memory cache
    for fact in report.base_facts:
        archivist.store_fact(
            session_id=session_id,
            fact=fact,
            source="Swarm Consensus",
            confidence=0.9
        )
    
    return {"report": report}

# --- 3. Graph Construction ---

def build_swarm_graph():
    workflow = StateGraph(SwarmState)
    
    # Add Nodes
    workflow.add_node("pedant", pedant_node)
    workflow.add_node("cello", cello_node)
    workflow.add_node("consensus", compile_consensus_node)
    
    # Define Topology
    # Simple Fork-Join Pattern using a dummy start
    workflow.add_node("start", lambda x: {}) 
    workflow.set_entry_point("start")
    
    workflow.add_edge("start", "pedant")
    workflow.add_edge("start", "cello")
    
    # Join -> Consensus
    workflow.add_edge("pedant", "consensus")
    workflow.add_edge("cello", "consensus")
    
    # End
    workflow.add_edge("consensus", END)
    
    return workflow.compile()

# Singleton graph instance
swarm_workflow = build_swarm_graph()

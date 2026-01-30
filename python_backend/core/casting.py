import json
from uuid import uuid4
from typing import Dict, Literal, List, Any
from fastapi import HTTPException
from .schemas import UserIntent, SymphonyScore, AgentConfig
from .model_catalogue import MODEL_CATALOGUE
from utils import extract_json
import logging

logger = logging.getLogger(__name__)

AGENT_DEFAULTS = {
    "First Violin (Logic)": {"section": "STRINGS", "prompt": "Logic."},
    "Second Violin (Nuance)": {"section": "STRINGS", "prompt": "Nuance."},
    "Cello (Fact-Base)": {"section": "STRINGS", "prompt": "Facts."},
    "Oboe (The Anchor)": {"section": "WINDS", "prompt": "Anchor."},
    "Clarinet (The Fracture)": {"section": "WINDS", "prompt": "Fracture."},
    "Flute (The Alchemist)": {"section": "WINDS", "prompt": "Alchemy."},
    "Trumpet (The Empiricist)": {"section": "BRASS", "prompt": "Empirical."},
    "Tuba (The Ethicist)": {"section": "BRASS", "prompt": "Ethical."},
    "Guild (Execution)": {"section": "PERCUSSION", "prompt": "Guild."},
    "The Chaos Theorist": {"section": "WINDS", "prompt": "Chaos."},
    "The Forensic Accountant": {"section": "STRINGS", "prompt": "Money."},
    "The Data Scientist": {"section": "STRINGS", "prompt": "Data."},
    "The Existentialist": {"section": "BRASS", "prompt": "Void."}
}

def generate_agent_roster(agent_weights: Dict[str, float], global_constraints: Dict[str, float] = None, style_profile: Any = None) -> List[AgentConfig]:
    roster = []
    style = style_profile or {"tone": "neutral", "complexity": 5}
    default_model = MODEL_CATALOGUE["huggingface"][0]["id"]

    # Sort agents by weight
    sorted_agents = sorted(agent_weights.items(), key=lambda item: item[1], reverse=True)
    
    # Limit to top 8 agents with weight > 0.1
    selected_agents = [agent for agent in sorted_agents if agent[1] > 0.1][:8]

    for role, weight in selected_agents:
        if role in AGENT_DEFAULTS:
            defaults = AGENT_DEFAULTS[role]
            agent = AgentConfig(
                id=f"dyn_{role.lower().replace(' ', '_')}",
                role=role,
                section=defaults["section"],
                model=default_model,
                systemPrompt=f"ROLE: {defaults['prompt']} STYLE: {style['tone']}",
                isActive=True
            )
            roster.append(agent)
            
    # Ensure at least one agent from each of the first 3 sections is present if possible
    sections_present = {agent.section for agent in roster}
    required_sections = {"STRINGS", "WINDS", "BRASS"}
    missing_sections = required_sections - sections_present

    for section in missing_sections:
        # Find the highest weighted agent of the missing section that is not already in the roster
        best_agent_for_section = None
        for role, weight in sorted_agents:
            if role in AGENT_DEFAULTS and AGENT_DEFAULTS[role]["section"] == section:
                if role not in [a.role for a in roster]:
                     best_agent_for_section = role
                     break # Found the best one
        
        if best_agent_for_section:
            defaults = AGENT_DEFAULTS[best_agent_for_section]
            agent = AgentConfig(
                id=f"dyn_{best_agent_for_section.lower().replace(' ', '_')}",
                role=best_agent_for_section,
                section=defaults["section"],
                model=default_model,
                systemPrompt=f"ROLE: {defaults['prompt']} STYLE: {style['tone']}",
                isActive=True
            )
            roster.append(agent)

    # Ensure there is always at least one agent.
    if not roster and sorted_agents:
        role, weight = sorted_agents[0]
        if role in AGENT_DEFAULTS:
            defaults = AGENT_DEFAULTS[role]
            agent = AgentConfig(
                id=f"dyn_{role.lower().replace(' ', '_')}",
                role=role,
                section=defaults["section"],
                model=default_model,
                systemPrompt=f"ROLE: {defaults['prompt']} STYLE: {style['tone']}",
                isActive=True
            )
            roster.append(agent)

    return roster

async def analyze_intent(user_intent: UserIntent) -> SymphonyScore:
    from core.llm_gateway import gateway
    from core.historian import archivist
    memory = archivist.get_style_profile()
    raw = ""
    try:
        logger.info(f"Analyzing intent: {user_intent.prompt[:100]}...")
        raw = await gateway.generate(f"Analyze: {memory}", user_intent.prompt)
        parsed = extract_json(raw)
        if not parsed or not parsed.get("agent_weights"):
            logger.warning(f"LLM analysis returned empty or invalid structure. Raw: {raw}")
            raise ValueError("LLM analysis failed to produce a valid structure.")
    except Exception as e:
        logger.error(f"Error during intent analysis: {e}\nRaw LLM Output was: {raw}")
        raise HTTPException(status_code=500, detail=f"Failed to analyze intent due to LLM or parsing error: {e}")

    style = parsed.get("style_profile", {"tone": "neutral", "complexity": 5})
    agents = generate_agent_roster(parsed.get("agent_weights", {}), parsed.get("constraints", {}), style)
    return SymphonyScore(
        id=uuid4(), user_intent=user_intent, entropy=parsed.get("entropy", 0.5),
        recommended_mode=parsed.get("recommended_mode", "WEAVER"),
        agent_weights=parsed.get("agent_weights", {}), constraints=parsed.get("constraints", {}),
        style_profile=style, title=parsed.get("title", "Symphony"), intent=parsed.get("intent", "Intent"), agents=agents
    )
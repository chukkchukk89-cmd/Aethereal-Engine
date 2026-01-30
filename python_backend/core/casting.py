import json
from uuid import uuid4
from typing import Dict, Literal, List, Any
from .schemas import UserIntent, SymphonyScore, AgentConfig
from utils import extract_json
import logging

logger = logging.getLogger(__name__)

NEURAL_PROFILES = {
    "SYNTACTIC": {"primary": "mistralai/Mixtral-8x7B-Instruct-v0.1", "fallbacks": ["ollama/mistral"]},
    "ABSTRACT": {"primary": "HuggingFaceH4/zephyr-7b-beta", "fallbacks": ["ollama/llama3"]},
    "GUARDRAIL": {"primary": "NousResearch/Hermes-2-Pro-Llama-3-8B", "fallbacks": ["ollama/llama3"]}
}

ROLE_PROFILE_MAP = {
    "First Violin (Logic)": "SYNTACTIC", "Second Violin (Nuance)": "ABSTRACT", "Cello (Fact-Base)": "SYNTACTIC",
    "Oboe (The Anchor)": "GUARDRAIL", "Clarinet (The Fracture)": "ABSTRACT", "Flute (The Alchemist)": "ABSTRACT",
    "Trumpet (The Empiricist)": "GUARDRAIL", "Tuba (The Ethicist)": "GUARDRAIL", "Guild (Execution)": "SYNTACTIC",
    "The Chaos Theorist": "ABSTRACT", "The Forensic Accountant": "SYNTACTIC", "The Data Scientist": "SYNTACTIC", "The Existentialist": "GUARDRAIL"
}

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
    from typing import Any
    roster = []
    style = style_profile or {"tone": "neutral", "complexity": 5}
    for role, defaults in AGENT_DEFAULTS.items():
        profile = NEURAL_PROFILES[ROLE_PROFILE_MAP.get(role, "SYNTACTIC")]
        agent = AgentConfig(
            id=f"def_{role.lower().replace(' ', '_')}",
            role=role, section=defaults["section"],
            model=profile["primary"], fallback_models=profile["fallbacks"],
            systemPrompt=f"ROLE: {defaults['prompt']} STYLE: {style['tone']}",
            isActive=True
        )
        roster.append(agent)
    return roster

async def analyze_intent(user_intent: UserIntent) -> SymphonyScore:
    from core.llm_gateway import gateway
    from core.historian import archivist
    memory = archivist.get_style_profile()
    try:
        raw = await gateway.generate(f"Analyze: {memory}", user_intent.prompt)
        parsed = extract_json(raw)
    except: parsed = {}
    style = parsed.get("style_profile", {"tone": "neutral", "complexity": 5})
    agents = generate_agent_roster(parsed.get("agent_weights", {}), parsed.get("constraints", {}), style)
    return SymphonyScore(
        id=uuid4(), user_intent=user_intent, entropy=parsed.get("entropy", 0.5),
        recommended_mode=parsed.get("recommended_mode", "WEAVER"),
        agent_weights=parsed.get("agent_weights", {}), constraints=parsed.get("constraints", {}),
        style_profile=style, title=parsed.get("title", "Symphony"), intent=parsed.get("intent", "Intent"), agents=agents
    )
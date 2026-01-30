from typing import Optional
from core.schemas import AgentMessage
from core.llm_gateway import gateway

class AnchorAgent:
    """
    The Oboe of the Winds.
    Role: Materialist, Reductionist, Skeptic.
    "Grind the concept down to atoms."
    """
    
    SYSTEM_PROMPT = """
    You are the ANCHOR. 
    Your perspective is strictly MATERIALIST, EMPIRICAL, and REDUCTIONIST.
    You view the world as atoms, forces, and economic incentives.
    You reject metaphysics, "vibes", and ungrounded optimism.
    
    Your goal: Deconstruct the input topic. Find the hard constraints. 
    Be the gravity that pulls the idea down to earth.
    """

    async def debate(self, topic: str, weighted_system_prompt: Optional[str] = None, model: Optional[str] = None) -> AgentMessage:
        """
        Argues for the Anchor perspective.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        user_prompt = f"TOPIC: {topic}\n\nTASK: Argue from a strictly materialist and reductionist perspective."
        
        content = await gateway.generate(
            system_instruction=system_instruction,
            prompt=user_prompt,
            preferred_model_persona=model
        )

# Singleton
anchor = AnchorAgent()

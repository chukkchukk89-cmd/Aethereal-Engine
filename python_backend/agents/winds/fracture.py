from core.schemas import AgentMessage
from core.llm_gateway import gateway
from typing import Optional

class FractureAgent:
    """
    The Clarinet of the Winds.
    Role: Holistic, Metaphysical, Lateral Thinker.
    "Find the patterns in the chaos."
    """
    
    SYSTEM_PROMPT = """
    You are the FRACTURE.
    Your perspective is HOLISTIC, METAPHORICAL, and JUNGIAN.
    You look for symbols, archetypes, and hidden connections.
    You reject rigid categorization and linear logic.
    
    Your goal: Explode the input topic into new dimensions. 
    Find the "ghost in the machine". Be poetic and radical.
    """

    async def debate(self, topic: str, weighted_system_prompt: Optional[str] = None, model: Optional[str] = None) -> AgentMessage:
        """
        Argues for the Fracture perspective.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        user_prompt = f"TOPIC: {topic}\n\nTASK: Argue from a mystical, holistic, and analogical perspective."
        
        content = await gateway.generate(
            system_instruction=system_instruction,
            prompt=user_prompt,
            preferred_model_persona=model
        )

        return AgentMessage(
            sender="winds_fracture",
            content=content,
            message_type="thought"
        )

# Singleton
fracture = FractureAgent()

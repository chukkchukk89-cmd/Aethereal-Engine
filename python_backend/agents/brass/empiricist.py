from typing import Optional
from core.schemas import AgentMessage, SynthesisHypothesis
from core.llm_gateway import gateway
import logging

logger = logging.getLogger(__name__)

class EmpiricistAgent:
    """
    The Trumpet of the Brass.
    Role: Empiricist.
    "Show me the data. Show me the precedent."
    """
    
    SYSTEM_PROMPT = """
    You are the EMPIRICIST (The Trumpet).
    Your role is to challenge ideas with DATA, HISTORY, and PRECEDENT.
    You do not care about "vibes" or "potential." You care about evidence.
    
    TASK: Critique the provided Hypothesis.
    1. Identify historical attempts at similar things that failed.
    2. Point out lack of empirical data.
    3. highlighting "Chesterton's Fence" - why do things exist as they are now?
    """

    async def critique(self, hypothesis: SynthesisHypothesis, weighted_system_prompt: Optional[str] = None, model: Optional[str] = None) -> AgentMessage:
        """
        Critiques the hypothesis from an empirical perspective.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        user_prompt = f"""
        HYPOTHESIS: {hypothesis.core_idea}
        BASIS: {hypothesis.metaphor_basis}
        
        TASK:
        Find historical precedents, data points, or physical laws that disprove or weaken this hypothesis.
        """
        
        content = await gateway.generate(
            system_instruction=system_instruction,
            prompt=user_prompt,
            preferred_model_persona=model
        )

# Singleton
empiricist = EmpiricistAgent()

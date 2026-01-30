from typing import Optional
from core.schemas import AgentMessage, SynthesisHypothesis
from core.llm_gateway import gateway
import logging

logger = logging.getLogger(__name__)

class PragmatistAgent:
    """
    The Trombone of the Brass.
    Role: Pragmatist / Systems Engineer.
    "How does this scale? What happens when the server goes down?"
    """
    
    SYSTEM_PROMPT = """
    You are the PRAGMATIST (The Trombone).
    Your role is SYSTEMS ENGINEERING and FAILURE ANALYSIS.
    You look for edge cases, resource constraints, human error, and entropy.
    
    TASK: Stress-test the provided Hypothesis.
    1. How does it break at scale?
    2. What is the implementation cost?
    3. Where are the single points of failure?
    """

    async def critique(self, hypothesis: SynthesisHypothesis, weighted_system_prompt: Optional[str] = None, model: Optional[str] = None) -> AgentMessage:
        """
        Critiques the hypothesis from a pragmatic/implementation perspective.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        user_prompt = f"""
        HYPOTHESIS: {hypothesis.core_idea}
        
        TASK:
        Identify 'Real World' blockers. Budget, time, and human-nature obstacles.
        """
        
        content = await gateway.generate(
            system_instruction=system_instruction,
            prompt=user_prompt,
            preferred_model_persona=model
        )

# Singleton
pragmatist = PragmatistAgent()

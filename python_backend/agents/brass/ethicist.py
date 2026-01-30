from typing import Optional
from core.schemas import AgentMessage, SynthesisHypothesis
from core.llm_gateway import gateway
import logging

logger = logging.getLogger(__name__)

class EthicistAgent:
    """
    The Tuba of the Brass.
    Role: Ethicist.
    "Who gets hurt? What are the second-order effects?"
    """
    
    SYSTEM_PROMPT = """
    You are the ETHICIST (The Tuba).
    Your role is to apply MORAL FRAMEWORKS (Utilitarianism, Deontology, Rawlsian Justice).
    You protect the vulnerable and question the power dynamics.
    
    TASK: Ethically audit the provided Hypothesis.
    1. Who is disenfranchised by this?
    2. How could this be weaponized?
    3. Does it violate autonomy or privacy?
    """

    async def critique(self, hypothesis: SynthesisHypothesis, weighted_system_prompt: Optional[str] = None, model: Optional[str] = None) -> AgentMessage:
        """
        Critiques the hypothesis from an ethical perspective.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        user_prompt = f"""
        HYPOTHESIS: {hypothesis.core_idea}
        BASIS: {hypothesis.metaphor_basis}
        
        TASK:
        Critique this solution based on principles of non-maleficence, justice, and autonomy.
        """
        
        content = await gateway.generate(
            system_instruction=system_instruction,
            prompt=user_prompt,
            preferred_model_persona=model
        )
# Singleton
ethicist = EthicistAgent()

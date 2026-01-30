from typing import List, Optional
from core.schemas import AgentMessage, SynthesisHypothesis
from core.llm_gateway import gateway
import json

class AlchemistAgent:
    """
    The Flute of the Winds.
    Role: Synthesizer.
    "Find the resonance between the Anchor and the Fracture."
    """
    
    SYSTEM_PROMPT = """
    You are the ALCHEMIST. 
    Your task is HIGHER-ORDER SYNTHESIS.
    You have heard the THESIS (from the Anchor) and the ANTITHESIS (from the Fracture).
    
    Do not just summarize them.
    Create a SYNTHESIS: A novel "Third Way" that incorporates the material constraints 
    of the Anchor with the creative expansion of the Fracture.
    
    Output must be valid JSON, enclosed in ```json...``` block, matching the SynthesisHypothesis schema.
    """

    async def synthesize(self, topic: str, anchor_view: str, fracture_view: str, weighted_system_prompt: Optional[str] = None, model: Optional[str] = None) -> SynthesisHypothesis:
        """
        Synthesizes the tension between Anchor and Fracture.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        user_prompt = f"""
        TOPIC: {topic}
        
        THE ANCHOR VIEW:
        {anchor_view}
        
        THE FRACTURE VIEW:
        {fracture_view}
        
        TASK:
        Synthesize these conflicting views into a novel 'Synthesis Hypothesis'. 
        Explain the core idea and the metaphor that binds them.
        """
        
        raw_response = await gateway.generate(
            system_instruction=system_instruction,
            prompt=user_prompt,
            preferred_model_persona=model
        )
        
        try:
            # Clean up potential markdown formatting ```json ... ```
            clean_json = raw_json.replace("```json", "").replace("```", "").strip()
            data = json.loads(clean_json)
            return SynthesisHypothesis(**data)
        except Exception:
            # Fallback if JSON parsing fails
            return SynthesisHypothesis(
                core_idea="Synthesis generation failed to format correctly.",
                supporting_arguments=["Raw output: " + raw_json[:200]],
                metaphor_basis="Chaos"
            )

# Singleton
alchemist = AlchemistAgent()

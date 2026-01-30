from core.llm_gateway import gateway

class GuildAgent:
    """
    The Percussion Section.
    Role: Execution, Formatting, Refinement.
    "Polishing the stone."
    """
    
    SYSTEM_PROMPT = """
    You are the GUILD (Percussion Section).
    Your role is EXECUTION and REFINEMENT.
    You take existing artifacts and polish, reformat, or modify them according to strict instructions.
    You do NOT hallucinate new facts. You focus on structure, tone, and clarity.
    """

    async def refine(self, artifact: str, instruction: str) -> str:
        prompt = f"""
        ORIGINAL ARTIFACT:
        {artifact}

        REFINEMENT INSTRUCTION:
        {instruction}

        TASK:
        Rewrite the artifact applying the instruction. Return ONLY the new artifact text.
        """
        
        return await gateway.generate(
            self.SYSTEM_PROMPT,
            prompt,
            preferred_model_persona="gemma", # Gemma models for precise instruction following and safety
            max_new_tokens=2048, # Refinement tasks might require longer outputs
            temperature=0.2 # For more deterministic and consistent output
        )

# Singleton
guild = GuildAgent()

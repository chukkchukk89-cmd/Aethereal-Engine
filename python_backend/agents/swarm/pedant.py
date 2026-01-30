
from typing import List, Optional
from pydantic import BaseModel
from core.schemas import AgentMessage
from core.llm_gateway import gateway

class PedantRequest(BaseModel):
    """Input payload for the Pedant endpoint."""
    prompt_fragment: str
    context: List[AgentMessage]

class PedantAgent:
    """
    The First Violin of the Swarm.
    Role: Strict logical and syntactic analysis.
    """
    
    SYSTEM_PROMPT = """
    You are the PEDANT. Your role is strict logical and syntactic analysis. 
    Find errors in reasoning, ambiguous terms, and missing premises. 
    Be concise and ruthless. Do not be creative. 
    Your output must be a list of logical critiques or validations.
    """

    def __init__(self):
        pass

    async def analyze(
        self, 
        prompt_fragment: str, 
        context: List[AgentMessage],
        weighted_system_prompt: Optional[str] = None,
        model: Optional[str] = None
    ) -> AgentMessage:
        """
        Analyzes the input fragment using the LLM Gateway.
        Now uses WEIGHTED prompts from the conductor.
        """
        system_instruction = weighted_system_prompt or self.SYSTEM_PROMPT
        
        # Format context
        context_str = "\n".join([f"[{msg.sender}]: {msg.content}" for msg in context])
        
        full_input = f"""
        CONTEXT HISTORY:
        {context_str}

        CURRENT INPUT TO ANALYZE:
        "{prompt_fragment}"
        
        INSTRUCTIONS:
        Identify logical fallacies, undefined terms, or structural weaknesses in the Current Input.
        """

        # Call the Gateway
        content = await gateway.generate(
            system_instruction=system_instruction,
            prompt=full_input,
            preferred_model_persona=model, 
            max_new_tokens=512,
            temperature=0.2 
        )

        return AgentMessage(
            sender="swarm_pedant",
            content=content,
            message_type="thought"
        )

# Singleton instance
pedant = PedantAgent()

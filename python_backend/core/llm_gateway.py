import os
import asyncio
import json
import aiohttp
from typing import Optional, List, Dict
from huggingface_hub import InferenceClient
from dotenv import load_dotenv
from loguru import logger
from core.circuit_breaker import circuit_breaker
from core.broadcaster import broadcaster
from pathlib import Path

# --- SECURE CONFIG LOADING ---
# Find the .env file relative to THIS file's location
BASE_DIR = Path(__file__).resolve().parent.parent
env_path = BASE_DIR / ".env"
load_dotenv(dotenv_path=env_path)

# Configure structured logging
logger.add("aethelred.log", rotation="10 MB", serialize=True)

class LLMGateway:
    """
    The Fortress of Aethelred.
    Implements the Unified Execution Chain with real-time activity broadcasting.
    """
    
    def __init__(self):
        self.hf_token = os.getenv("HUGGINGFACE_TOKEN") or os.getenv("HUGGINGFACE_API_TOKEN")
        self.gemini_key = os.getenv("GEMINI_API_KEY")
        self.ollama_base_url = None # Set to None as Ollama is being removed.
        
        # FINAL DIAGNOSTIC
        logger.critical(f"GATEWAY INIT: Looking for .env at {env_path}")
        logger.critical(f"HF_TOKEN detected: {bool(self.hf_token)}")
        
        # Ollama Model Configurations (Removed)
        self.ollama_llama_models = []
        self.ollama_gemma_models = []
        self.ollama_mistral_models = []
        self.ollama_default_text_model = None
        self.ollama_embedding_model = None
        
        self.hf_client = None
        if self.hf_token:
            self.hf_client = InferenceClient(token=self.hf_token)
            logger.critical(f"Hugging Face Client initialized (ID: {self.hf_token[:6]}...)")
        else:
            logger.critical("Hugging Face Client FAILED: No token found in environment.")

        self.gemini_client = None
        if self.gemini_key and self.gemini_key != "PLACEHOLDER_CHANGE_ME":
            try:
                from google import genai
                self.gemini_client = genai.Client(api_key=self.gemini_key)
                logger.critical("Gemini Client initialized.")
            except ImportError:
                logger.error("google-genai not installed.")

    def _parse_model_list(self, model_str: Optional[str]) -> List[str]:
        if not model_str:
            return []
        return [m.strip() for m in model_str.split(',') if m.strip()]

    async def _attempt_gemini(self, system: str, prompt: str, model_name: str, max_new_tokens: int, temperature: float) -> str:
        if not self.gemini_client:
            raise ValueError("Gemini client not initialized.")
        
        try:
            config = {
                "system_instruction": system,
                "generation_config": {
                    "max_output_tokens": max_new_tokens,
                    "temperature": temperature
                }
            }
            # Run in executor since it's a synchronous call usually
            loop = asyncio.get_running_loop()
            response = await loop.run_in_executor(
                None, 
                lambda: self.gemini_client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=config
                )
            )
            return response.text.strip()
        except Exception as e:
            logger.error(f"Gemini {model_name} failed: {e}")
            raise

    async def generate(self, system_instruction: str, prompt: str, preferred_model_persona: Optional[str] = None, max_new_tokens: int = 512, temperature: float = 0.3, session_id: Optional[str] = None) -> str:
        """
        The Universal Generation Endpoint.
        Chain of Command: Persona-preferred models -> Fallbacks -> Emergency Message.
        """
        if not circuit_breaker.allow_request("llm_generation"):
            logger.critical("CIRCUIT BREAKER TRIPPED.")
            return "System Overload: Cascading failure prevention active."

        if not prompt or len(prompt.strip()) == 0:
            return ""

        # Signal START of API activity
        if session_id:
            broadcaster.broadcast_sync(session_id, "graph", {"node": "BUSY_START", "status": "active"})

        result = ""
        try:
            # Determine the ordered list of models to try
            model_chain = self._get_model_chain(preferred_model_persona)
            logger.info(f"Model Chain: {model_chain}")
            
            for index, model_name in enumerate(model_chain):
                if not model_name: continue
                try:
                    if index > 0: await asyncio.sleep(0.5) 
                    logger.info(f"Attempting LLM: {model_name}")

                    if model_name.startswith("gemini"):
                        if self.gemini_client:
                            result = await self._attempt_gemini(system_instruction, prompt, model_name, max_new_tokens, temperature)
                        else:
                            logger.warning("Gemini model requested but no client initialized.")
                    elif self.hf_client:
                        result = await self._attempt_huggingface_model(model_name, system_instruction, prompt, max_new_tokens, temperature)
                    else:
                        logger.warning(f"No provider available for model: {model_name}")
                    
                    if result: 
                        logger.success(f"Success with {model_name}")
                        break 
                except Exception as e:
                    logger.warning(f"LLM {model_name} Failed: {e}")
            
            if not result:
                result = "System Note: All cognitive nodes offline. Please check Ollama instance or Hugging Face API token."
                
        finally:
            if session_id:
                broadcaster.broadcast_sync(session_id, "graph", {"node": "BUSY_END", "status": "idle"})
                
        return result

    def _get_model_chain(self, persona: Optional[str]) -> List[str]:
        """
        Constructs a prioritized list of models.
        """
        chain = []
        
        # 1. Hugging Face Models (Highest Priority based on user request)
        if self.hf_client:
            # We add specific models defined in conductor.py or generic ones
            chain.extend([
                "mistralai/Mistral-7B-Instruct-v0.3",
                "HuggingFaceH4/zephyr-7b-beta",
                "mistralai/Mixtral-8x7B-Instruct-v0.1"
            ])

        # 2. Gemini Fallback
        if self.gemini_client:
            chain.append("gemini-2.0-flash-exp")


            
        return chain

    # Removed _attempt_gemini method

    async def _attempt_huggingface_model(self, model: str, system: str, prompt: str, max_new_tokens: int, temperature: float) -> str:
        if not self.hf_client:
            raise ValueError("Hugging Face Inference Client not initialized. HUGGINGFACE_API_TOKEN missing.")
        
        full_prompt = f"{system}\n\n{prompt}"
        # Basic token check for HF models (approximate)
        # Assuming 1 token ~ 4 characters for a rough estimate
        max_prompt_length = 2000 # A conservative estimate for many HF models
        truncated_prompt = self._truncate_prompt(full_prompt, max_prompt_length)
        
        loop = asyncio.get_running_loop()
        def _call():
            return self.hf_client.text_generation(
                model=model, 
                prompt=truncated_prompt, 
                max_new_tokens=max_new_tokens, 
                temperature=temperature, 
                return_full_text=False
            )
        return await asyncio.wait_for(loop.run_in_executor(None, _call), timeout=45.0) # Increased timeout



    def _truncate_prompt(self, prompt: str, max_length: int) -> str:
        """
        Truncates the prompt to fit within the maximum context window.
        Uses a simple character-based truncation as a proxy for tokens.
        A more advanced implementation would use a proper tokenizer.
        """
        if len(prompt) > max_length:
            logger.warning(f"Prompt truncated from {len(prompt)} to {max_length} characters.")
            return prompt[:max_length]
        return prompt



gateway = LLMGateway()

import asyncio
import json
import logging
from typing import Dict, Any, Optional

from core.llm_gateway import gateway

logger = logging.getLogger("FallbackHandler")

def get_fallback_response(task_type: str, error: str) -> str:
    """
    Returns a context-aware, non-breaking placeholder string based on the task type.
    """
    logger.warning(f"Fallback triggered for {task_type}: {error}")
    
    placeholders = {
        "scoping": "Unable to analyze intent due to system load. Please proceed with default configuration.",
        "analysis": "The Pedant agent is currently unavailable. Analysis will be limited to basic heuristics.",
        "synthesis": "Synthesis generation failed. Providing a standard aggregation of inputs.",
        "critique": "Adversarial critique unavailable. Proceeding with caution.",
        "refinement": "Refinement service offline. Returning original artifact."
    }
    
    return placeholders.get(task_type.lower(), "Service temporarily unavailable. Please try again.")

class JSONRepair:
    """
    Utility to fix malformed JSON strings using a cheap LLM.
    """
    
    @staticmethod
    def _get_default_for_schema(schema_hint: str) -> str:
        """Returns a minimal valid JSON structure for known schemas to prevent crashes."""
        defaults = {
            "SymphonyScore": json.dumps({
                "title": "Fallback Symphony",
                "intent": "Error in processing",
                "entropy": 0.5,
                "breadth": 50,
                "agents": [],
                "constraints": [],
                "version": "1.0.0",
                "recommended_mode": "WEAVER",
                "timestamp": 0.0
            }),
            "AgentMessage": json.dumps({
                "sender": "system",
                "content": "Error processing message.",
                "message_type": "thought",
                "timestamp": 0.0
            }),
            "SwarmConsensusReport": json.dumps({
                "base_facts": [],
                "friction_points": [],
                "agent_contributions": {}
            }),
             "SynthesisHypothesis": json.dumps({
                "core_idea": "Synthesis unavailable",
                "supporting_arguments": [],
                "metaphor_basis": "None"
            }),
             "ChallengeLog": json.dumps({
                "empirical_challenges": [],
                "pragmatic_challenges": [],
                "ethical_challenges": []
             })
        }
        return defaults.get(schema_hint, "{}")

    @staticmethod
    async def repair_invalid_json(bad_json: str, schema_hint: str) -> str:
        """
        Attempts to fix invalid JSON using Gemini Flash.
        Timeout: 5s, Retries: 2.
        """
        system_prompt = f"You are a JSON Repair Bot. Fix the provided invalid JSON to match the '{schema_hint}' schema. Return ONLY the valid JSON string. Do not include markdown formatting."
        
        prompt = f"Invalid JSON:\n{bad_json}"
        
        for attempt in range(2):
            try:
                # We enforce a strict timeout for the repair call to avoid hanging
                repaired = await asyncio.wait_for(
                    gateway.generate(
                        system_instruction=system_prompt,
                        prompt=prompt,
                        preferred_model="gemini-2.0-flash-exp" # Fast model
                    ),
                    timeout=5.0
                )
                
                # Cleanup potential markdown code blocks if the model adds them
                clean = repaired.replace("```json", "").replace("```", "").strip()
                
                # Verify it parses
                json.loads(clean)
                return clean
                
            except Exception as e:
                logger.warning(f"JSON Repair attempt {attempt+1} failed: {e}")
                continue
        
        logger.error(f"All JSON repair attempts failed for {schema_hint}. Returning default.")
        return JSONRepair._get_default_for_schema(schema_hint)

json_repair = JSONRepair()

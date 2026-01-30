from pathlib import Path
from typing import Any
import json
import re

def pydantic_serializer(obj: Any) -> Any:
    """
    JSON serializer for objects not serializable by default json code.
    Handles Pydantic models by calling model_dump().
    """
    if hasattr(obj, 'model_dump'):
        return obj.model_dump()
    return str(obj)

def get_project_root() -> Path:
    """
    Returns the root directory of the backend using pathlib.
    """
    return Path(__file__).parent

def extract_json(text: str) -> dict:
    """
    Robustly extracts a JSON object from a string that might contain markdown or preambles.
    """
    try:
        # 1. Try direct parse
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # 2. Regex to find the first outer { ... } block
    # This regex balances braces to some extent but for simple nested structures it usually works.
    # A fully recursive parser is overkill, usually the LLM outputs ```json { ... } ```
    
    # Try finding markdown code blocks first
    json_code_block = re.search(r'```json\s*(\{.*?\})\s*```', text, re.DOTALL)
    if json_code_block:
        try:
            return json.loads(json_code_block.group(1))
        except:
            pass
            
    # Try finding just the first brace pair
    # Note: simple greedy match might fail on nested braces if not careful, but usually sufficient for LLM outputs
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except:
            pass
            
    raise ValueError("Could not extract valid JSON from text")
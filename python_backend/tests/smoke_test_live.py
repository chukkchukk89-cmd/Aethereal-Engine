
import sys
import os
import asyncio
from dotenv import load_dotenv

# Add parent directory to sys.path to import core modules
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from core.llm_gateway import gateway

async def run_smoke_test():
    load_dotenv()
    
    api_key = os.getenv("HUGGINGFACE_API_TOKEN")
    if not api_key:
        print("❌ SKIPPING: HUGGINGFACE_API_TOKEN not found in env.")
        return

    print(f"🔥 Starting Smoke Test with API Key: {api_key[:5]}...")
    
    try:
        # 1. Test Gateway directly
        print("--- Step 1: Testing LLM Gateway (Hugging Face) ---")
        prompt = "In one short sentence, define 'Symphony'."
        response = await gateway.generate(
            system_instruction="You are a helpful assistant.", 
            prompt=prompt,
            preferred_model="HuggingFaceH4/zephyr-7b-beta"
        )
        
        print(f"✅ Gateway Response: {response.strip()}")
        
        if "System Note" in response:
            print("⚠️ WARNING: Fallback was triggered. Check internet or quota.")
        
        # 2. Validation
        if len(response) > 5:
            print("\n✨ SMOKE TEST PASSED: Pipeline is connected to the outside world.")
        else:
            print("\n❌ FAILURE: Response too short or empty.")
            
    except Exception as e:
        print(f"\n❌ CRITICAL FAILURE: {str(e)}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(run_smoke_test())

import uvicorn
import os
import asyncio
import sys
from fastapi import FastAPI, HTTPException, Body, Request, UploadFile, File
from fastapi.responses import StreamingResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pydantic import BaseModel
from loguru import logger
import logging
from typing import Optional, Any, Dict, List
from core.model_catalogue import MODEL_CATALOGUE

# Import Core Logic
from core.schemas import UserIntent, SymphonyScore, AgentMessage, SwarmConsensusReport, SynthesisHypothesis, ChallengeLog, ScopingRequest, RerollPromptRequest, AgentConfig
from core.casting import analyze_intent
from core.historian import archivist
from core.llm_gateway import gateway
from core.broadcaster import broadcaster
from core.controller import controller
from limiter import limiter

# Import Agents & Workflows
from agents.swarm.pedant import pedant, PedantRequest
from agents.percussion.guild import guild
from workflows.swarm_graph import swarm_workflow
from workflows.master_graph import master_workflow, MasterState

# Load environment variables
load_dotenv()

# --- Logging Setup ---
class InterceptHandler(logging.Handler):
    def emit(self, record):
        try:
            level = logger.level(record.levelname).name
        except ValueError:
            level = record.levelno
        frame, depth = logging.currentframe(), 2
        while frame.f_code.co_filename == logging.__file__:
            frame = frame.f_back
            depth += 1
        logger.opt(depth=depth, exception=record.exc_info).log(level, record.getMessage())

logging.basicConfig(handlers=[InterceptHandler()], level=0, force=True)

app = FastAPI(
    title="Aethelred Engine Backend",
    description="Orchestration API for the Multi-Agent Symphony",
    version="1.0.0"
)

# Register Rate Limiter
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class RefineRequest(BaseModel):
    artifact: str
    instruction: str

@app.get("/api/health")
async def health_check():
    return {"status": "online", "service": "Aethelred Engine"}

@app.get("/api/models/catalogue")
async def get_model_catalogue():
    return MODEL_CATALOGUE

@app.get("/api/models/catalogue")
async def get_model_catalogue():
    return MODEL_CATALOGUE

# --- STREAMING ENDPOINTS ---

@app.get("/api/stream/log")
async def stream_logs(session_id: str):
    return StreamingResponse(
        broadcaster.subscribe(session_id, event_filter="log"),
        media_type="text/event-stream"
    )

@app.get("/api/stream/graph")
async def stream_graph(session_id: str):
    return StreamingResponse(
        broadcaster.subscribe(session_id, event_filter="graph"),
        media_type="text/event-stream"
    )

@app.post("/api/workflow/start_stream")
async def start_workflow_stream(score: SymphonyScore):
    session_id = str(score.id)
    archivist.create_session(score)
    controller.register_session(session_id)
    
    logger.info(f"Starting workflow session: {session_id} for '{score.title}'")

    async def run_workflow():
        try:
            broadcaster.broadcast_sync(session_id, "graph", {"node": "CONDUCTOR", "status": "active"})
            
            initial_state: MasterState = {
                "score": score,
                "swarm_report": None,
                "hypothesis": None,
                "challenge_log": None,
                "loop_count": 0
            }
            
            start_msg = AgentMessage(
                sender="conductor", 
                content=f"Starting Symphony: {score.title}", 
                message_type="thought"
            )
            archivist.add_message(score.id, start_msg)
            
            await master_workflow.ainvoke(initial_state)
            
            broadcaster.broadcast_sync(session_id, "graph", {"node": "PERCUSSION", "status": "success"})
            logger.success(f"Workflow {session_id} completed successfully.")
            
        except Exception as e:
            logger.exception(f"Workflow {session_id} failed.")
            err_msg = AgentMessage(
                sender="system_error",
                content=f"Workflow Error: {str(e)}",
                message_type="challenge"
            )
            archivist.add_message(score.id, err_msg)
            broadcaster.broadcast_sync(session_id, "graph", {"node": "CONDUCTOR", "status": "error"})
        finally:
            await broadcaster.close_session(session_id)
            controller.cleanup_session(session_id)

    asyncio.create_task(run_workflow())
    return {"session_id": session_id, "status": "started"}

# --- CONTROL ENDPOINTS ---

@app.post("/api/workflow/pause")
async def pause_workflow(request: Request):
    data = await request.json()
    session_id = data.get("session_id")
    if session_id:
        controller.pause(session_id)
        return {"status": "paused"}
    raise HTTPException(400, "Missing session_id")

@app.post("/api/workflow/resume")
async def resume_workflow(request: Request):
    data = await request.json()
    session_id = data.get("session_id")
    if session_id:
        controller.resume(session_id)
        return {"status": "resumed"}
    raise HTTPException(400, "Missing session_id")

@app.post("/api/workflow/force_synthesis")
async def force_synthesis(request: Request):
    data = await request.json()
    session_id = data.get("session_id")
    if session_id:
        controller.set_force_synthesis(session_id)
        return {"status": "interrupt_flagged"}
    raise HTTPException(400, "Missing session_id")

@app.post("/api/workflow/refine")
async def refine_artifact(req: RefineRequest):
    try:
        new_text = await guild.refine(req.artifact, req.instruction)
        return {"refined_artifact": new_text}
    except Exception as e:
        logger.error(f"Refinement error: {e}")
        raise HTTPException(500, f"Refinement failed: {str(e)}")

@app.get("/api/session/{session_id}/history")
async def get_session_history(session_id: str):
    try:
        messages = archivist.get_session_context(session_id, limit=100)
        return {"history": messages}
    except Exception as e:
        logger.error(f"Failed to fetch history for {session_id}: {e}")
        raise HTTPException(status_code=404, detail="Session not found")

# --- STANDARD ENDPOINTS ---

@app.post("/api/chat/scoping")
async def scoping_chat_endpoint(request: ScopingRequest):
    try:
        conversation_text = ""
        for msg in request.history:
            role = "USER" if msg.role == 'user' else "CONDUCTOR"
            conversation_text += f"{role}: {msg.content}\n"
            
        system_prompt = (
            "You are the Conductor of the Aethelred Engine. Help the user scope a Wicked Problem. "
            "Match their tone. If they are casual, be casual. If they are simple, avoid jargon. "
            "Use your Learned Style Profile if provided."
        )
        response_text = await gateway.generate(system_prompt, conversation_text)
        return {"response": response_text}
    except Exception as e:
        logger.error(f"Scoping chat error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/conductor/analyze", response_model=SymphonyScore)
async def analyze_endpoint(intent: UserIntent):
    return await analyze_intent(intent)

@app.post("/api/agents/pedant")
async def run_pedant_agent(request: PedantRequest):
    return await pedant.analyze(request.prompt_fragment, request.context)

@app.post("/api/agents/reroll_prompt")
async def reroll_prompt_endpoint(request: RerollPromptRequest):
    try:
        system_instruction = "You are an Expert Prompt Engineer."
        user_prompt = f"AGENT ROLE: {request.role}"
        new_prompt = await gateway.generate(system_instruction, user_prompt)
        return {"new_prompt": new_prompt.strip().replace('"', '')}
    except Exception as e:
        logger.error(f"Reroll error: {e}")
        raise HTTPException(status_code=500, detail=f"Reroll failed: {str(e)}")

@app.post("/api/interdrive")
async def save_to_interdrive(agent: AgentConfig):
    archivist.save_custom_agent(agent)
    return {"status": "saved"}

@app.get("/api/interdrive")
async def get_interdrive():
    return {"agents": archivist.get_interdrive_agents()}

@app.delete("/api/interdrive/{agent_id}")
async def delete_from_interdrive(agent_id: str):
    archivist.delete_custom_agent(agent_id)
    return {"status": "deleted"}

@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    from ingestion import process_uploaded_file
    return await process_uploaded_file(file)

# --- STATIC FILES ---
if os.path.exists("dist"):
    app.mount("/", StaticFiles(directory="dist", html=True), name="static")

if __name__ == "__main__":
    # --- SEED INTERDRIVE WITH DEFAULTS ---
    try:
        from core.casting import AGENT_DEFAULTS, ROLE_PROFILE_MAP, NEURAL_PROFILES
        from core.schemas import AgentConfig
        
        current_interdrive = archivist.get_interdrive_agents()
        if not current_interdrive:
            logger.info("Seeding InterDrive with Amplified Archetypes using Hugging Face defaults...")
            default_hf_model = MODEL_CATALOGUE["huggingface"][0]["id"] # Get the first Hugging Face model

            for name, data in AGENT_DEFAULTS.items():
                clean_id = f"def_{name.lower().replace(' ', '_').replace('(', '').replace(')', '')}"
                
                cfg = AgentConfig(
                    id=clean_id,
                    role=name,
                    section=data["section"],
                    model=default_hf_model, # Use the default Hugging Face model
                    systemPrompt=data["prompt"],
                    isActive=True
                )
                archivist.save_custom_agent(cfg)
    except Exception as e:
        logger.error(f"Seeding failed: {e}")

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
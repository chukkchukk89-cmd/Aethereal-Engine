import uvicorn
import json
import asyncio
import time
from fastapi import FastAPI, Request, UploadFile, File
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler
from typing import AsyncGenerator

# Core Imports
from core.schemas import SymphonyScore, AgentMessage
from core.broadcaster import broadcaster
from core.historian import archivist
from core.utils import pydantic_serializer

# Workflow Imports
from workflows.master_graph import master_workflow, MasterState

from .limiter import limiter
from .ingestion import process_uploaded_file

app = FastAPI()

# Register Rate Limiter State
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

def map_agent_to_section(sender: str) -> str:
    """Maps internal agent IDs to frontend sections."""
    if "swarm" in sender or "pedant" in sender or "cello" in sender:
        return "STRINGS"
    if "winds" in sender or "anchor" in sender or "fracture" in sender:
        return "WINDS"
    if "brass" in sender or "empiricist" in sender:
        return "BRASS"
    if "conductor" in sender:
        return "PERCUSSION" # Or system
    return "PERCUSSION"

def convert_msg_to_log_entry(msg: AgentMessage) -> dict:
    """Converts backend AgentMessage to frontend LogEntry."""
    return {
        "id": f"msg-{msg.timestamp}",
        "timestamp": msg.timestamp * 1000, # JS uses ms
        "agentId": msg.sender.upper(),
        "section": map_agent_to_section(msg.sender),
        "message": msg.content,
        "type": "output" if msg.message_type != "thought" else "info"
    }

async def workflow_event_generator(score: SymphonyScore) -> AsyncGenerator[str, None]:
    """
    1. Starts the Master Workflow in a background task.
    2. Subscribes to the Broadcaster for this session.
    3. Yields SSE events to the frontend.
    """
    
    session_id = str(score.id)
    
    # A. Initialize Session
    archivist.create_session(score)
    
    # B. Define Background Task
    async def run_workflow():
        try:
            initial_state: MasterState = {
                "score": score,
                "swarm_report": None,
                "hypothesis": None,
                "challenge_log": None
            }
            # Add initial start message
            start_msg = AgentMessage(
                sender="conductor", 
                content=f"Starting Symphony: {score.title}", 
                message_type="thought",
                timestamp=time.time()
            )
            archivist.add_message(score.id, start_msg)
            
            # Execute Graph
            final_state = await master_workflow.ainvoke(initial_state)
            
            # Process Final Artifact if available
            if final_state.get('challenge_log'):
                # Synthetic artifact generation log
                end_msg = AgentMessage(
                    sender="conductor_guild",
                    content="Symphony Complete. Artifact Generated.",
                    message_type="synthesis",
                    timestamp=time.time()
                )
                archivist.add_message(score.id, end_msg)
                
        except Exception as e:
            err_msg = AgentMessage(
                sender="system_error",
                content=f"Workflow Error: {str(e)}",
                message_type="challenge",
                timestamp=time.time()
            )
            archivist.add_message(score.id, err_msg)
        finally:
            # Signal Done
            await broadcaster.close_session(session_id)

    # C. Start Workflow
    task = asyncio.create_task(run_workflow())
    
    # D. Stream Events
    # The frontend expects { "nodeName": { "logs": [...], "activeSection": ... } }
    # We will wrap our LogEntry updates in this structure.
    
    async for event in broadcaster.subscribe(session_id):
        if isinstance(event, AgentMessage):
            log_entry = convert_msg_to_log_entry(event)
            
            payload = {
                "broadcaster": {
                    "logs": [log_entry],
                    "activeSection": log_entry["section"]
                }
            }
            
            # Special case for final artifact to trigger frontend state change
            if event.message_type == "synthesis" and "Artifact" in event.content:
                 payload["broadcaster"]["artifact"] = event.content

            data = json.dumps(payload, default=pydantic_serializer)
            yield f"data: {data}\n\n"

    yield "data: [DONE]\n\n"
    
    # Ensure task is done
    await task

@app.post("/stream")
@limiter.limit("10/minute") 
async def stream_workflow(request: Request, score: SymphonyScore) -> StreamingResponse:
    return StreamingResponse(
        workflow_event_generator(score), 
        media_type="text/event-stream"
    )

@app.post("/upload")
@limiter.limit("5/minute")
async def upload_document(request: Request, file: UploadFile = File(...)):
    result = await process_uploaded_file(file)
    return JSONResponse(content=result)

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)

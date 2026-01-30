import asyncio
import os
import json
import logging
from typing import Dict, AsyncGenerator, Any, Literal
from pydantic import BaseModel
import redis.asyncio as redis

logger = logging.getLogger("AethelredBroadcaster")

class BroadcastEvent(BaseModel):
    type: Literal['log', 'graph', 'control']
    session_id: str
    data: Any

class Broadcaster:
    """
    Hybrid Pub/Sub mechanism for Aethelred.
    Automatically upgrades to Redis if REDIS_URL is present.
    Falls back to In-Memory for local dev.
    """
    def __init__(self):
        self.redis_url = os.getenv("REDIS_URL")
        self.redis_client = None
        self._local_channels: Dict[str, list[asyncio.Queue]] = {}
        
        if self.redis_url:
            try:
                self.redis_client = redis.from_url(self.redis_url, decode_responses=True)
                logger.info(f"Broadcaster connected to Redis: {self.redis_url}")
            except Exception as e:
                logger.error(f"Redis connection failed: {e}. Falling back to memory.")
                self.redis_client = None

    def broadcast_sync(self, session_id: str, type: str, data: Any):
        """
        Non-blocking broadcast. Fires and forgets to either Redis or Memory.
        """
        try:
            payload = BroadcastEvent(type=type, session_id=session_id, data=data)
            json_payload = payload.model_dump_json()

            if self.redis_client:
                # Redis Publish (Async call inside sync wrapper requires a trick or just run_coroutine_threadsafe)
                # For simplicity in this codebase, we assume there's an event loop running.
                try:
                    loop = asyncio.get_running_loop()
                    loop.create_task(self.redis_client.publish(f"session:{session_id}", json_payload))
                except RuntimeError:
                    # No loop? fallback or just drop (shouldn't happen in FastAPI)
                    pass
            else:
                # In-Memory Fallback
                if session_id in self._local_channels:
                    for q in self._local_channels[session_id]:
                        q.put_nowait(payload)
        except Exception as e:
            logger.error(f"Broadcast failed: {e}")

    async def subscribe(self, session_id: str, event_filter: str = None) -> AsyncGenerator[str, None]:
        """
        Yields SSE formatted strings.
        Transparently subscribes to Redis OR Memory.
        """
        if self.redis_client:
            # --- REDIS PATH ---
            pubsub = self.redis_client.pubsub()
            await pubsub.subscribe(f"session:{session_id}")
            try:
                async for message in pubsub.listen():
                    if message['type'] == 'message':
                        raw_data = message['data']
                        event_data = json.loads(raw_data)
                        
                        event_type = event_data.get('type')
                        payload = event_data.get('data')

                        if event_type == 'control' and payload == "__DONE__":
                            yield "event: control\ndata: [DONE]\n\n"
                            break

                        if event_filter and event_type != event_filter:
                            continue

                        json_out = json.dumps(payload, default=str)
                        yield f"event: {event_type}\ndata: {json_out}\n\n"
            finally:
                await pubsub.unsubscribe(f"session:{session_id}")
        
        else:
            # --- MEMORY PATH (Original Logic) ---
            queue = asyncio.Queue()
            if session_id not in self._local_channels:
                self._local_channels[session_id] = []
            self._local_channels[session_id].append(queue)

            try:
                while True:
                    event: BroadcastEvent = await queue.get()
                    
                    if event.type == 'control' and event.data == "__DONE__":
                        yield "event: control\ndata: [DONE]\n\n"
                        break
                    
                    if event_filter and event.type != event_filter:
                        continue

                    json_data = json.dumps(event.data, default=str)
                    yield f"event: {event.type}\ndata: {json_data}\n\n"
            finally:
                if session_id in self._local_channels and queue in self._local_channels[session_id]:
                    self._local_channels[session_id].remove(queue)
                    if not self._local_channels[session_id]:
                        del self._local_channels[session_id]

    async def close_session(self, session_id: str):
        self.broadcast_sync(session_id, 'control', "__DONE__")

# Singleton
broadcaster = Broadcaster()
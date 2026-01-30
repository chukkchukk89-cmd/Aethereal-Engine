import asyncio
from typing import Dict, Optional
import logging

logger = logging.getLogger("AethelredController")

class SessionControlState:
    def __init__(self):
        self.pause_event = asyncio.Event()
        self.pause_event.set() # Default to running (not paused)
        self.force_synthesis_flag = False

class SessionController:
    """
    Manages the execution flow of active sessions.
    Allows external API calls to Pause, Resume, or Interrupt running graphs.
    """
    def __init__(self):
        self._sessions: Dict[str, SessionControlState] = {}

    def register_session(self, session_id: str):
        self._sessions[session_id] = SessionControlState()

    def cleanup_session(self, session_id: str):
        if session_id in self._sessions:
            del self._sessions[session_id]

    # --- Pause / Resume Logic ---

    def pause(self, session_id: str):
        if session_id in self._sessions:
            self._sessions[session_id].pause_event.clear()
            logger.info(f"Session {session_id} PAUSED")

    def resume(self, session_id: str):
        if session_id in self._sessions:
            self._sessions[session_id].pause_event.set()
            logger.info(f"Session {session_id} RESUMED")

    async def wait_if_paused(self, session_id: str):
        """
        Called by Graph Nodes. If paused, this awaits until resumed.
        """
        if session_id in self._sessions:
            await self._sessions[session_id].pause_event.wait()

    # --- Interrupt Logic ---

    def set_force_synthesis(self, session_id: str):
        if session_id in self._sessions:
            self._sessions[session_id].force_synthesis_flag = True
            logger.info(f"Session {session_id} FORCE SYNTHESIS FLAGGED")

    def check_force_synthesis(self, session_id: str) -> bool:
        if session_id in self._sessions:
            return self._sessions[session_id].force_synthesis_flag
        return False

# Singleton
controller = SessionController()

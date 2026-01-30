import sqlite3
import json
import time
from typing import List, Dict, Optional
from uuid import UUID
from pathlib import Path
from .schemas import SymphonyScore, AgentMessage, AgentConfig
from .broadcaster import broadcaster

DB_PATH = Path("aethelred_memory.db")

class Archivist:
    """
    The persistent memory layer of the Aethelred Engine.
    Manages sessions, message logs, and the 'fading' fact cache.
    """

    def __init__(self, db_path: Path = DB_PATH):
        self.db_path = db_path
        self._init_db()

    def _get_conn(self):
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self):
        """Initializes the SQL schema."""
        conn = self._get_conn()
        cursor = conn.cursor()
        
        # 1. Sessions Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                created_at REAL,
                score_json TEXT
            );
        """)

        # 2. Messages Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT,
                sender TEXT,
                content TEXT,
                message_type TEXT,
                timestamp REAL,
                FOREIGN KEY(session_id) REFERENCES sessions(id)
            );
        """)

        # 3. Facts Table (The Knowledge Cache)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS facts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT,
                fact_text TEXT,
                source TEXT,
                confidence REAL,
                last_updated REAL,
                FOREIGN KEY(session_id) REFERENCES sessions(id)
            );
        """)

        # 4. InterDrive Agents Table (Persistent library)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS interdrive_agents (
                id TEXT PRIMARY KEY,
                role TEXT,
                section TEXT,
                model TEXT,
                system_prompt TEXT,
                is_custom INTEGER DEFAULT 1,
                created_at REAL
            );
        """)

        # 5. Style Memory Table (Learning)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS style_memory (
                user_id TEXT PRIMARY KEY,
                tone_profile TEXT,
                avg_complexity REAL,
                jargon_frequency REAL,
                last_updated REAL
            );
        """)
        
        conn.commit()
        conn.close()

    def update_style_profile(self, tone: str, complexity: float, jargon: float):
        """Learns from the current session to update long-term style memory."""
        conn = self._get_conn()
        try:
            conn.execute(
                """
                INSERT INTO style_memory (user_id, tone_profile, avg_complexity, jargon_frequency, last_updated)
                VALUES ('default_user', ?, ?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                    tone_profile = excluded.tone_profile,
                    avg_complexity = (avg_complexity + excluded.avg_complexity) / 2,
                    jargon_frequency = (jargon_frequency + excluded.jargon_frequency) / 2,
                    last_updated = excluded.last_updated
                """,
                (tone, complexity, jargon, time.time())
            )
            conn.commit()
        finally:
            conn.close()

    def get_style_profile(self) -> Dict:
        """Retrieves the learned style profile."""
        conn = self._get_conn()
        try:
            cursor = conn.execute("SELECT * FROM style_memory WHERE user_id = 'default_user'")
            row = cursor.fetchone()
            if row: return dict(row)
            return {"tone_profile": "neutral", "avg_complexity": 0.5, "jargon_frequency": 0.1}
        finally:
            conn.close()

    # --- INTERDRIVE METHODS ---

    def save_custom_agent(self, agent: AgentConfig):
        """Saves an agent to the InterDrive."""
        conn = self._get_conn()
        try:
            conn.execute(
                """
                INSERT OR REPLACE INTO interdrive_agents (id, role, section, model, system_prompt, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (agent.id, agent.role, agent.section, agent.model, agent.systemPrompt, time.time())
            )
            conn.commit()
        finally:
            conn.close()

    def get_interdrive_agents(self) -> List[Dict]:
        """Retrieves all agents from the InterDrive."""
        conn = self._get_conn()
        try:
            cursor = conn.execute("SELECT * FROM interdrive_agents ORDER BY created_at DESC")
            return [dict(row) for row in cursor.fetchall()]
        finally:
            conn.close()

    def delete_custom_agent(self, agent_id: str):
        """Removes an agent from the InterDrive."""
        conn = self._get_conn()
        try:
            conn.execute("DELETE FROM interdrive_agents WHERE id = ?", (agent_id,))
            conn.commit()
        finally:
            conn.close()

    def create_session(self, score: SymphonyScore) -> UUID:
        """
        Initializes a new session in the database.
        """
        conn = self._get_conn()
        try:
            conn.execute(
                "INSERT OR REPLACE INTO sessions (id, created_at, score_json) VALUES (?, ?, ?)",
                (str(score.id), time.time(), score.model_dump_json())
            )
            conn.commit()
            return score.id
        finally:
            conn.close()

    def add_message(self, session_id: UUID, message: AgentMessage):
        """
        Logs an agent message to the history AND broadcasts it to listeners.
        """
        conn = self._get_conn()
        try:
            conn.execute(
                """
                INSERT INTO messages (session_id, sender, content, message_type, timestamp)
                VALUES (?, ?, ?, ?, ?)
                """,
                (str(session_id), message.sender, message.content, message.message_type, message.timestamp)
            )
            conn.commit()
            
            # BROADCAST FOR SSE
            broadcaster.broadcast_sync(str(session_id), message)
            
        finally:
            conn.close()

    def get_session_context(self, session_id: UUID, limit: int = 20) -> List[AgentMessage]:
        """
        Retrieves context with 'Anchor Strategy'.
        Returns: [First Message (Intent)] + [Last N-1 Messages]
        """
        conn = self._get_conn()
        try:
            # 1. Get the very first message (The Anchor)
            cursor_first = conn.execute(
                """
                SELECT sender, content, message_type, timestamp 
                FROM messages 
                WHERE session_id = ? 
                ORDER BY id ASC 
                LIMIT 1
                """,
                (str(session_id),)
            )
            first_row = cursor_first.fetchone()
            
            # 2. Get the recent N-1 messages
            limit_recent = max(1, limit - 1)
            cursor_recent = conn.execute(
                """
                SELECT sender, content, message_type, timestamp 
                FROM messages 
                WHERE session_id = ? 
                ORDER BY id DESC 
                LIMIT ?
                """,
                (str(session_id), limit_recent)
            )
            recent_rows = cursor_recent.fetchall()
            
            # 3. Combine and Deduplicate
            messages = []
            
            if first_row:
                messages.append(AgentMessage(
                    sender=first_row['sender'],
                    content=first_row['content'],
                    message_type=first_row['message_type'],
                    timestamp=first_row['timestamp']
                ))
            
            recent_msgs = [
                AgentMessage(
                    sender=row['sender'],
                    content=row['content'],
                    message_type=row['message_type'],
                    timestamp=row['timestamp']
                ) for row in recent_rows
            ]
            
            # Reverse recent to chronological
            recent_msgs = recent_msgs[::-1]
            
            # Avoid duplicating the first message if session is short
            for msg in recent_msgs:
                if not messages or msg.content != messages[0].content:
                    messages.append(msg)
                    
            return messages
        finally:
            conn.close()

    def store_fact(self, session_id: UUID, fact: str, source: str, confidence: float = 0.9):
        """
        Stores or updates a fact. If verified again, confidence resets to high.
        """
        conn = self._get_conn()
        try:
            conn.execute(
                """
                INSERT INTO facts (session_id, fact_text, source, confidence, last_updated)
                VALUES (?, ?, ?, ?, ?)
                """,
                (str(session_id), fact, source, confidence, time.time())
            )
            conn.commit()
        finally:
            conn.close()

    def decay_and_get_facts(self, session_id: UUID, min_confidence: float = 0.5) -> Dict[str, float]:
        """
        The "Forgetting" Mechanism:
        1. Decays confidence of ALL facts in this session by 10%.
        2. Returns only facts that remain above the threshold.
        """
        conn = self._get_conn()
        try:
            # 1. Decay
            conn.execute(
                "UPDATE facts SET confidence = confidence * 0.9 WHERE session_id = ?",
                (str(session_id),)
            )
            conn.commit()

            # 2. Retrieve Survivors
            cursor = conn.execute(
                "SELECT fact_text, confidence FROM facts WHERE session_id = ? AND confidence >= ?",
                (str(session_id), min_confidence)
            )
            
            return {row['fact_text']: row['confidence'] for row in cursor.fetchall()}
        finally:
            conn.close()

# Singleton Instance
archivist = Archivist()

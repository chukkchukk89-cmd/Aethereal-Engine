from pydantic import BaseModel
from typing import List, Optional, Literal
from enum import Enum

class AgentSection(str, Enum):
    STRINGS = 'STRINGS'
    WINDS = 'WINDS'
    BRASS = 'BRASS'
    PERCUSSION = 'PERCUSSION'

class AgentRole(str, Enum):
    VIOLIN_1 = 'First Violin (Logic)'
    VIOLIN_2 = 'Second Violin (Nuance)'
    VIOLA = 'Viola (Structure)'
    CELLO = 'Cello (Fact-Base)'
    OBOE = 'Oboe (The Anchor)'
    CLARINET = 'Clarinet (The Fracture)'
    FLUTE = 'Flute (The Alchemist)'
    TRUMPET = 'Trumpet (Empiricist)'
    TROMBONE = 'Trombone (Pragmatist)'
    TUBA = 'Tuba (Ethicist)'
    GUILD = 'Guild (Execution)'

class AgentConfig(BaseModel):
    id: str
    role: AgentRole
    section: AgentSection
    model: str
    systemPrompt: str
    isActive: bool

class SymphonyScore(BaseModel):
    title: str
    intent: str
    entropy: int
    breadth: int
    agents: List[AgentConfig]
    constraints: List[str]
    version: str
    timestamp: float

class LogEntry(BaseModel):
    id: str
    timestamp: float
    agentId: str
    section: AgentSection
    message: str
    type: Literal['info', 'output', 'error', 'synthesis']

class AethelredState(BaseModel):
    score: SymphonyScore
    logs: List[LogEntry]
    artifact: str
    activeSection: Optional[AgentSection] = None
    swarmReport: Optional[str] = None
    colliderTranscript: Optional[str] = None
    brassChallenge: Optional[str] = None

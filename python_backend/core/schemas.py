from __future__ import annotations
from typing import List, Optional, Dict, Literal, Any
from uuid import UUID, uuid4
from pydantic import BaseModel, Field, ConfigDict

# --- AGENT CONFIG ---
class AgentConfig(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    role: str
    section: str
    model: str
    fallback_models: List[str] = Field(default_factory=list)
    systemPrompt: str
    isActive: bool = True

# --- USER INTENT ---
class UserIntent(BaseModel):
    model_config = ConfigDict(frozen=True)
    prompt: str
    uploaded_document_paths: Optional[List[str]] = None
    user_constraints: Optional[Dict[str, str]] = None

# --- SYMPHONY SCORE ---
class SymphonyScore(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: UUID = Field(default_factory=uuid4)
    user_intent: UserIntent
    entropy: float = Field(..., ge=0.0, le=1.0)
    recommended_mode: Literal["SWARM", "COLLIDER", "WEAVER"]
    agent_weights: Dict[str, float] = Field(default_factory=dict)
    title: str = "Untitled Symphony"
    intent: str = "Generic Intent"
    constraints: Dict[str, float] = Field(default_factory=dict)
    style_profile: Dict[str, Any] = Field(default_factory=lambda: {"tone": "neutral", "complexity": 5})
    agents: List[AgentConfig] = Field(default_factory=list) 
    breadth: int = 50

# --- DATA MODELS ---
class AgentMessage(BaseModel):
    model_config = ConfigDict(frozen=True)
    sender: str
    content: str
    message_type: Literal["thought", "fact", "challenge", "synthesis"]
    timestamp: float = Field(default_factory=lambda: __import__("time").time())

class SwarmConsensusReport(BaseModel):
    model_config = ConfigDict(frozen=True)
    base_facts: List[str]
    friction_points: List[str]
    agent_contributions: Dict[str, str]

class SynthesisHypothesis(BaseModel):
    model_config = ConfigDict(frozen=True)
    core_idea: str
    supporting_arguments: List[str]
    metaphor_basis: Optional[str] = None

class ChallengeLog(BaseModel):
    model_config = ConfigDict(frozen=True)
    empirical_challenges: List[str] = Field(default_factory=list)
    pragmatic_challenges: List[str] = Field(default_factory=list)
    ethical_challenges: List[str] = Field(default_factory=list)

# --- REQUEST MODELS ---
class ChatHistoryItem(BaseModel):
    role: Literal['user', 'assistant']
    content: str

class ScopingRequest(BaseModel):
    history: List[ChatHistoryItem]

class RerollPromptRequest(BaseModel):
    role: str
    current_prompt: Optional[str] = None
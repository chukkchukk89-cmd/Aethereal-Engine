import time
import math
from dataclasses import dataclass
from typing import List, Dict

@dataclass
class MemoryBlock:
    id: str
    content: str
    timestamp: float
    access_count: int
    importance_score: float  # 0.0 to 1.0 (Set by Agent/User)

class RFMMemoryManager:
    def __init__(self, context_limit_tokens: int):
        self.limit = context_limit_tokens
        self.memory_store: List[MemoryBlock] = []
        self.weights = {'R': 0.4, 'F': 0.3, 'M': 0.3}

    def _calculate_score(self, block: MemoryBlock) -> float:
        # Recency: Exponential decay
        recency = math.exp(-0.001 * (time.time() - block.timestamp))
        # Frequency: Log-normalized access
        frequency = math.log1p(block.access_count)
        # Importance: Direct multiplier
        importance = block.importance_score
        
        return (self.weights['R'] * recency + 
                self.weights['F'] * frequency + 
                self.weights['M'] * importance)

    def evict_and_consolidate(self):
        """Identifies low-score blocks and moves them to 'Archival Memory'."""
        self.memory_store.sort(key=self._calculate_score, reverse=True)
        # Implementation of active pruning: keep only top-tier signal
        kept = self.memory_store[:len(self.memory_store)//2]
        evicted = self.memory_store[len(self.memory_store)//2:]
        
        print(f"DEBUG: Evicted {len(evicted)} low-signal blocks to Archival.")
        self.memory_store = kept
        return evicted

# Usage:
# manager = RFMMemoryManager(8192)
# manager.memory_store.append(MemoryBlock("auth_logic", "...", time.time(), 1, 0.9))

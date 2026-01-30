
import time
from typing import Dict, Tuple

class CircuitBreaker:
    """
    Prevents cascading API calls and infinite loops.
    Tracks global and per-method call volume within a sliding window.
    """
    
    def __init__(self, limit: int = 60, window: int = 60):
        self.limit = limit
        self.window = window
        self.calls: Dict[str, list[float]] = {}
        
    def allow_request(self, key: str = "global") -> bool:
        now = time.time()
        
        if key not in self.calls:
            self.calls[key] = []
            
        # Clean up old timestamps
        self.calls[key] = [t for t in self.calls[key] if now - t < self.window]
        
        if len(self.calls[key]) >= self.limit:
            return False
            
        self.calls[key].append(now)
        return True

# Global breaker instance
# Limits the entire backend to 60 LLM calls per minute to prevent bill shock/infinite loops
circuit_breaker = CircuitBreaker(limit=60, window=60)

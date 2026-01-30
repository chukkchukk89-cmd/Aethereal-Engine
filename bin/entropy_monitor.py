import numpy as np

def check_circuit_breaker(action_probs, threshold=0.7):
    """
    Evaluates the policy entropy. 
    If entropy is too high, the agent is 'guessing' and must stop.
    """
    entropy = -np.sum(action_probs * np.log2(action_probs + 1e-9))
    
    if entropy > threshold:
        return {
            "status": "TRIPPED",
            "reason": "High Policy Entropy",
            "entropy_value": entropy,
            "action_candidates": action_probs
        }
    return {"status": "STABLE"}

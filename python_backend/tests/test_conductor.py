import pytest
from unittest.mock import AsyncMock, patch
from core.casting import analyze_intent
from core.schemas import UserIntent, SymphonyScore

def test_analyze_intent_creative_trigger():
    """
    Test that prompts with creative keywords trigger high entropy and COLLIDER mode.
    """
    prompt = "Design a novel metaphor for the internet using biological concepts."
    intent = UserIntent(prompt=prompt)
    score = analyze_intent(intent)
    
    assert score.entropy >= 0.7, "Creative prompt should have high entropy"
    assert score.recommended_mode == "COLLIDER", "Creative prompt should route to Collider"
    assert "Clarinet (The Fracture)" in score.agent_weights

def test_analyze_intent_logical_trigger():
    """
    Test that prompts with logical keywords trigger low entropy and SWARM mode.
    """
    prompt = "Analyze the facts of this legal case and list verification steps."
    intent = UserIntent(prompt=prompt)
    score = analyze_intent(intent)
    
    assert score.entropy <= 0.3, "Logical prompt should have low entropy"
    assert score.recommended_mode == "SWARM", "Logical prompt should route to Swarm"
    assert "First Violin (Logic)" in score.agent_weights

def test_analyze_intent_documents_lower_entropy():
    """
    Test that uploaded documents lower the entropy to ensure grounding.
    """
    prompt = "Create a story based on this file."
    intent = UserIntent(
        prompt=prompt, 
        uploaded_document_paths=["doc.pdf"]
    )
    score = analyze_intent(intent)
    
    # "Create a story" would normally be 0.8 entropy. 
    # Document presence should pull it down.
    assert score.entropy < 0.8, "Documents should lower entropy"

def test_analyze_intent_default_weaver():
    """
    Test fallback to Weaver mode for neutral prompts.
    """
    prompt = "What is the status of the server?"
    intent = UserIntent(prompt=prompt)
    score = analyze_intent(intent)
    
    # Defaults defined in conductor.py
    assert score.recommended_mode == "WEAVER"
    assert score.entropy == 0.5

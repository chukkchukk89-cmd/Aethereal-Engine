import pytest
from unittest.mock import MagicMock, patch, AsyncMock
from core.schemas import SymphonyScore, UserIntent, SynthesisHypothesis, ChallengeLog
from workflows.master_graph import master_workflow

@pytest.mark.asyncio
async def test_master_workflow_end_to_end_collider_mode():
    """
    Integration Test: Runs the Master Graph in 'COLLIDER' mode.
    Verifies flow: Start -> Collider -> Brass -> End.
    Mocks all external AI, DB, and Broadcast calls.
    """
    
    # 1. Setup Data for High Entropy (Creative) Flow
    intent = UserIntent(prompt="Create a manifesto for digital rights")
    score = SymphonyScore(
        user_intent=intent,
        entropy=0.9,
        recommended_mode="COLLIDER", # Force collider path
        title="Integration Test"
    )
    
    initial_state = {
        "score": score,
        "swarm_report": None,
        "hypothesis": None,
        "challenge_log": None
    }

    # 2. Mock ALL external dependencies
    with patch('core.llm_gateway.gateway.generate', new_callable=AsyncMock) as mock_gateway, \
         patch('core.historian.archivist') as mock_archivist, \
         patch('core.broadcaster.broadcaster.broadcast_sync') as mock_broadcast, \
         patch('core.controller.controller.wait_if_paused', new_callable=AsyncMock) as mock_wait, \
         patch('agents.winds.alchemist.alchemist.synthesize', new_callable=AsyncMock) as mock_alchemist_synth:

        # --- Setup Mock Returns ---
        
        # Generic gateway return for Anchor/Fracture/Brass agents
        mock_gateway.return_value = "Mocked Agent Output"
        
        # Specific return for Alchemist (must be a Pydantic object)
        mock_alchemist_synth.return_value = SynthesisHypothesis(
            core_idea="Digital rights are natural rights",
            supporting_arguments=["Argument A", "Argument B"],
            metaphor_basis="The Digital Garden"
        )
        
        # 3. Execute Graph
        # This will run through the nodes defined in master_graph.py
        result = await master_workflow.ainvoke(initial_state)
        
        # 4. Assertions & Verification
        
        # A. Route Verification: SWARM should be skipped in COLLIDER mode
        assert result.get("swarm_report") is None, "Swarm should be skipped in Collider mode"
        
        # B. Collider Execution: Hypothesis should be generated
        assert result.get("hypothesis") is not None
        assert result["hypothesis"].core_idea == "Digital rights are natural rights"
        
        # C. Brass Execution: Challenge Log should be generated
        assert result.get("challenge_log") is not None
        assert isinstance(result["challenge_log"], ChallengeLog)
        # Note: The 'compile_challenges_node' in adversary_graph.py manually aggregates messages
        # Our mock gateway returns "Mocked Agent Output" for all 3 brass agents.
        
        # D. Broadcaster Verification
        # Ensure the graph emitted state updates (Active/Success)
        assert mock_broadcast.call_count > 0
        
        # Check specific broadcast calls if needed (e.g., verifying 'COLLIDER' active)
        args_list = [call.args for call in mock_broadcast.call_args_list]
        # Check if any call sent type='graph' with node='COLLIDER'
        collider_active_sent = any(
            (str(score.id) == args[0] and args[1] == 'graph' and args[2].get('node') == 'COLLIDER')
            for args in args_list
        )
        assert collider_active_sent, "Broadcaster should have announced COLLIDER node activation"

@pytest.mark.asyncio
async def test_master_workflow_swarm_mode():
    """
    Integration Test: Runs the Master Graph in 'SWARM' mode.
    Verifies flow: Start -> Swarm -> Collider -> Brass -> End.
    """
    intent = UserIntent(prompt="Fact check this article")
    score = SymphonyScore(
        user_intent=intent,
        entropy=0.2,
        recommended_mode="SWARM",
        title="Swarm Integration Test"
    )
    
    initial_state = {
        "score": score,
        "swarm_report": None,
        "hypothesis": None,
        "challenge_log": None
    }
    
    # We need to mock swarm_workflow too since it's a subgraph call in master_graph
    # Or let it run (which requires mocking its internals like in test_swarm_workflow).
    # For a clean integration test of MASTER routing, it's easier to mock the subgraph call result.
    
    mock_swarm_result = {
        "report": MagicMock(
            base_facts=["Fact 1"], 
            friction_points=["Friction 1"], 
            agent_contributions={}
        )
    }

    with patch('core.llm_gateway.gateway.generate', new_callable=AsyncMock) as mock_gateway, \
         patch('core.historian.archivist'), \
         patch('core.broadcaster.broadcaster.broadcast_sync'), \
         patch('core.controller.controller.wait_if_paused', new_callable=AsyncMock), \
         patch('workflows.swarm_graph.swarm_workflow.ainvoke', new_callable=AsyncMock) as mock_swarm_invoke, \
         patch('workflows.collider_graph.collider_workflow.ainvoke', new_callable=AsyncMock) as mock_collider_invoke, \
         patch('workflows.adversary_graph.adversary_workflow.ainvoke', new_callable=AsyncMock) as mock_brass_invoke:

        mock_swarm_invoke.return_value = mock_swarm_result
        mock_collider_invoke.return_value = {"hypothesis": MagicMock()}
        mock_brass_invoke.return_value = {"challenge_log": MagicMock()}

        await master_workflow.ainvoke(initial_state)

        # Swarm should be called
        mock_swarm_invoke.assert_called_once()
        # Collider should be called (standard flow)
        mock_collider_invoke.assert_called_once()
        # Brass should be called
        mock_brass_invoke.assert_called_once()

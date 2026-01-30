import pytest
from unittest.mock import MagicMock, patch, AsyncMock
from core.schemas import SymphonyScore, UserIntent, AgentMessage, SwarmConsensusReport

# Import the workflow
from workflows.swarm_graph import swarm_workflow

@pytest.mark.asyncio
async def test_swarm_workflow_execution():
    """
    Tests the Swarm Graph execution.
    Mocks: Pedant Agent, LLM Gateway, Archivist, Librarian.
    """
    # 1. Setup Input State
    intent = UserIntent(prompt="Analyze the logic of Aethelred")
    score = SymphonyScore(
        user_intent=intent,
        entropy=0.2,
        recommended_mode="SWARM",
        title="Test Symphony"
    )
    
    initial_state = {
        "score": score,
        "messages": [],
        "report": None
    }

    # 2. Prepare Mocks
    mock_pedant_response = AgentMessage(
        sender="swarm_pedant", 
        content="Logical analysis complete: No fallacies found.", 
        message_type="thought"
    )
    
    # 3. Patch Dependencies
    with patch('agents.swarm.pedant.pedant.analyze', new_callable=AsyncMock) as mock_pedant_analyze, \
         patch('core.llm_gateway.gateway.generate', new_callable=AsyncMock) as mock_gateway, \
         patch('core.historian.archivist') as mock_archivist, \
         patch('core.librarian.librarian.query_context', return_value=[]):
        
        # Configure behaviors
        mock_pedant_analyze.return_value = mock_pedant_response
        
        # The consensus node calls gateway.generate to create the report summary
        # We assume the code in swarm_graph.py uses a manual instantiation fallback 
        # or parses this output. The provided code manually instantiates `SwarmConsensusReport`,
        # so this return value just needs to exist.
        mock_gateway.return_value = "Consensus analysis mock output"

        # 4. Execute
        result = await swarm_workflow.ainvoke(initial_state)

        # 5. Assertions
        assert result is not None
        
        # Check if Pedant was called
        mock_pedant_analyze.assert_called_once()
        
        # Check Output Report
        assert "report" in result
        report = result["report"]
        assert isinstance(report, SwarmConsensusReport)
        
        # Verify the mock logic in `compile_consensus_node` was reached
        assert "User intent is valid." in report.base_facts
        assert "swarm_pedant" in report.agent_contributions

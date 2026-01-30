
import { AgentConfig, SymphonyScore, AgentRole } from "../../types";
import { callPedantAgent } from "./agents/pedant";
import { callHuggingFace } from "../../services/huggingFaceService";

// 3.1.2: Swarm Section Logic
// This service acts as the dispatcher for the "Strings" section.

export const runStringAgent = async (
  agent: AgentConfig, 
  score: SymphonyScore, 
  context: string
): Promise<string> => {
  
  // Specific implementation for Violin 1 (Pedant)
  if (agent.role === AgentRole.VIOLIN_1) {
    return await callPedantAgent(agent, score.intent, context);
  }

  // Generic Hugging Face Runner for other agents
  // This allows us to use the specific model assigned in AgentConfig
  
  const userPrompt = `
    SYMPHONY INTENT: "${score.intent}"
    
    CONTEXT:
    ${context}

    YOUR ROLE: ${agent.role}
    
    TASK: Perform your specific function in the symphony. 
    If you are the Cello, provide facts.
    If you are the Oboe, be skeptical.
    If you are the Clarinet, be creative.
    
    Keep output concise (max 150 words).
  `;

  // Call the centralized HF service which handles queuing/pacing
  return await callHuggingFace(agent.model, userPrompt, agent.systemPrompt);
};


import { AgentConfig } from "../../../types";
import { callHuggingFace } from "../../../services/huggingFaceService";

export const callPedantAgent = async (
  agent: AgentConfig,
  intent: string,
  context: string
): Promise<string> => {
  try {
    const userPrompt = `
      PRIMARY INTENT: "${intent}"
      
      PREVIOUS CONTEXT:
      ${context || "No previous context."}

      TASK: Analyze the Primary Intent and any Previous Context. 
      Identify logical fallacies, structural weaknesses, missing prerequisites, or ambiguous definitions.
      You are the "First Violin" - the voice of pure logic and structure.
      
      OUTPUT FORMAT:
      Provide a concise bulleted list of logical observations.
    `;

    // Use the specific HF model assigned to this agent in constants.ts
    const output = await callHuggingFace(agent.model, userPrompt, agent.systemPrompt);
    return output;

  } catch (error) {
    console.error("Pedant Agent Error:", error);
    return `[Error] Agent execution failed: ${(error as Error).message}`;
  }
};

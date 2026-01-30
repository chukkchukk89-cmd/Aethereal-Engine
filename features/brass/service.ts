
import { AgentConfig, SymphonyScore, AgentRole } from "../../types";
import { callHuggingFace } from "../../services/huggingFaceService";

// 3.4. Brass Section Logic (The Adversary)

export const runBrassAgent = async (
  agent: AgentConfig, 
  score: SymphonyScore, 
  hypothesis: string
): Promise<string> => {

  let specificPrompt = "";

  switch (agent.role) {
    case AgentRole.TRUMPET: // Empiricist
      specificPrompt = `
        ROLE: The Empiricist (Data/History)
        HYPOTHESIS: "${hypothesis}"
        TASK: Challenge this hypothesis using historical precedent or data requirements. What evidence is missing? When has this failed before?
        OUTPUT: A ruthless empirical critique.
      `;
      break;

    case AgentRole.TUBA: // Ethicist
      specificPrompt = `
        ROLE: The Ethicist (Moral Frameworks)
        HYPOTHESIS: "${hypothesis}"
        TASK: Audit this hypothesis for unintended consequences. Who gets hurt? Does it increase inequality? 
        OUTPUT: An ethical impact warning.
      `;
      break;
      
    // Trombone logic can be handled here or via generic fallback if mapped
    default:
      specificPrompt = `
        ROLE: ${agent.role}
        HYPOTHESIS: "${hypothesis}"
        TASK: Critique this idea based on your specific expertise (Systems Engineering/Pragmatism). Find the failure points.
      `;
  }

  return await callHuggingFace(agent.model, specificPrompt, agent.systemPrompt);
};

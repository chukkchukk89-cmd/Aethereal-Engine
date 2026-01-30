
import { AgentConfig, SymphonyScore, AgentRole } from "../../types";
import { callHuggingFace } from "../../services/huggingFaceService";

// 3.3. Wind Section Logic (The Collider)

export const runWindAgent = async (
  agent: AgentConfig, 
  score: SymphonyScore, 
  context: string // The "Friction Point" or previous context
): Promise<string> => {

  let specificPrompt = "";

  switch (agent.role) {
    case AgentRole.OBOE: // Anchor
      specificPrompt = `
        ROLE: The Anchor (Materialist/Skeptic)
        INPUT TOPIC: "${context}"
        TASK: Deconstruct this topic. Identify the hard material constraints, economic incentives, and physical limitations. Reject wishful thinking.
        OUTPUT: A sharp, skeptical analysis in one paragraph.
      `;
      break;

    case AgentRole.CLARINET: // Fracture
      specificPrompt = `
        ROLE: The Fracture (Mystic/Holistic)
        INPUT TOPIC: "${context}"
        TASK: Expand this topic. Find hidden connections, metaphors, and archetypes. Ignore rigid categories.
        OUTPUT: A creative, lateral-thinking perspective in one paragraph.
      `;
      break;

    case AgentRole.FLUTE: // Alchemist
      specificPrompt = `
        ROLE: The Alchemist (Synthesizer)
        DEBATE TRANSCRIPT:
        ${context}
        
        TASK: Synthesize a "Third Way" that resolves the tension in the transcript above. Create a novel metaphor that honors both the material constraints and the creative possibilities.
        OUTPUT: The Synthesis.
      `;
      break;

    default:
      specificPrompt = `
        ROLE: ${agent.role}
        CONTEXT: ${context}
        TASK: Provide your specific perspective.
      `;
  }

  return await callHuggingFace(agent.model, specificPrompt, agent.systemPrompt);
};

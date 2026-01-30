import { SymphonyScore } from "../../types";
import { generateScoreFromContext } from "../../services/llmService";

/**
 * Conductor Logic Bridge
 * Now proxies to the unified backend service.
 */

export const conductSymphony = async (chatHistory: string): Promise<SymphonyScore> => {
  return generateScoreFromContext(chatHistory);
};
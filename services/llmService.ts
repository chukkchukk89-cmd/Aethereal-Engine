// Service to handle LLM calls via the Aethelred Engine backend.
import { SymphonyScore } from '../types';

export const callLLM = async (
  systemPrompt: string, 
  userPrompt: string,
  preferredModelPersona?: string, 
  maxNewTokens?: number,
  temperature?: number
): Promise<string> => {
  
  try {
      const response = await fetch(`/api/llm/generate`, { 
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
              system_instruction: systemPrompt,
              prompt: userPrompt,
              preferred_model_persona: preferredModelPersona,
              max_new_tokens: maxNewTokens,
              temperature: temperature
          })
      });

      if (!response.ok) {
          const errText = await response.text();
          console.error(`[Backend LLM Service Error] ${response.status}: ${errText}`);
          return `[System] Backend LLM API Error: ${response.status}. ${errText}`;
      }

      const data = await response.json();
      return data.generated_text;

  } catch (error) {
      console.error("[Backend LLM Service Call Failed]", error);
      return `[System] Error calling backend LLM service: ${(error as Error).message}`;
  }
};

export const generateScoreFromContext = async (chatHistory: string): Promise<SymphonyScore> => {
    try {
        const response = await fetch(`/api/conductor/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ intent: chatHistory })
        });
        if (!response.ok) throw new Error("Failed to analyze intent");
        return await response.json();
    } catch (e) {
        console.error(e);
        throw e;
    }
};
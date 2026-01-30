import { LogEntry, AgentSection } from '../types';
import { archivist } from './memory/store';

interface UpdatePayload {
  logs?: LogEntry[];
  activeSection?: AgentSection;
  artifact?: string;
}

export interface StreamUpdateResult {
  logs: LogEntry[];
  activeSection: AgentSection | null;
  artifact: string | null;
}

/**
 * Parses a raw text chunk from the SSE stream and updates the Archivist.
 * Returns the latest state to be set in the UI.
 */
export const processSSEChunk = (
  chunk: string, 
  currentLogs: LogEntry[]
): StreamUpdateResult | null => {
  const lines = chunk.split('\n');
  let result: StreamUpdateResult | null = null;

  for (const line of lines) {
    if (!line.startsWith('data: ')) continue;
    
    const dataStr = line.slice(6);
    if (dataStr.trim() === '[DONE]') return { logs: [], activeSection: null, artifact: 'DONE' }; // Signal done

    try {
      const event = JSON.parse(dataStr);
      const nodeName = Object.keys(event)[0];
      const updates: UpdatePayload = event[nodeName];

      if (!updates) continue;

      // Initialize result object if we have updates
      if (!result) {
        result = { logs: [], activeSection: null, artifact: null };
      }

      if (updates.logs && Array.isArray(updates.logs)) {
        updates.logs.forEach((log: LogEntry) => {
          archivist.addLog(log);
        });
        result.logs = [...archivist.getLogs()];
      }

      if (updates.activeSection) {
        result.activeSection = updates.activeSection;
      }

      if (updates.artifact) {
        result.artifact = updates.artifact;
      }

    } catch (err) {
      console.warn("Failed to parse SSE event", err);
    }
  }

  return result;
};

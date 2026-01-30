import { LogEntry, SymphonyScore, AgentSection } from '../../types';

// The Archivist: Manages the "Project Bible" (State & Memory)
// Implements strict state management and confidence decay for facts.

const STORAGE_KEY = 'aethelred_archivist_v2';

export interface Fact {
  id: string;
  content: string;
  source: string;
  confidence: number; // 0.0 to 1.0
  lastVerified: number;
}

export interface ArchivistState {
  version: string;
  sessionIds: string[];
  currentSessionId: string | null;
  logs: LogEntry[]; // The "Context Window"
  facts: Record<string, Fact>; // The "Knowledge Base"
  scores: Record<string, SymphonyScore>; // Historical Scores
}

const defaultState: ArchivistState = {
  version: '2.0.0',
  sessionIds: [],
  currentSessionId: null,
  logs: [],
  facts: {},
  scores: {}
};

class Archivist {
  private state: ArchivistState;

  constructor() {
    this.state = this.load();
    // Auto-save on window close/refresh could be added here
  }

  private load(): ArchivistState {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? { ...defaultState, ...JSON.parse(stored) } : defaultState;
    } catch (e) {
      console.warn("Archivist: LocalStorage unavailable, using transient memory.");
      return defaultState;
    }
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (e) {
      console.error("Archivist: Failed to save state", e);
    }
  }

  // --- Public API ---

  public initSession(score: SymphonyScore) {
    const sessionId = `session_${Date.now()}`;
    this.state.currentSessionId = sessionId;
    this.state.sessionIds.push(sessionId);
    this.state.scores[sessionId] = score;
    this.state.logs = []; // Clear context for new session (or we could archive old logs)
    this.save();
    return sessionId;
  }

  public addLog(log: LogEntry) {
    this.state.logs.push(log);
    this.save();
  }

  public getContext(limit = 10): string {
    // Returns the last N logs formatted as a script
    // Used by agents to understand what just happened
    return this.state.logs
      .slice(-limit)
      .map(l => `[${l.agentId}]: ${l.message}`)
      .join('\n');
  }

  public addFact(content: string, source: string, confidence = 1.0) {
    const id = Math.random().toString(36).substring(7);
    this.state.facts[id] = {
      id,
      content,
      source,
      confidence,
      lastVerified: Date.now()
    };
    this.save();
  }

  /**
   * decayConfidence:
   * Called at the end of every major cycle.
   * Reduces confidence of all cached facts by 10%.
   * Facts below 0.3 are considered "stale" and effectively forgotten (filtered out in getFacts).
   */
  public decayConfidence() {
    const DECAY_RATE = 0.1;
    let decayedCount = 0;
    
    for (const id in this.state.facts) {
      this.state.facts[id].confidence *= (1 - DECAY_RATE);
      decayedCount++;
    }
    
    console.log(`[Archivist] Applied confidence decay to ${decayedCount} facts.`);
    this.save();
  }

  public getFacts(minConfidence = 0.3): Fact[] {
    return Object.values(this.state.facts)
      .filter(f => f.confidence >= minConfidence)
      .sort((a, b) => b.confidence - a.confidence);
  }

  public getLogs(): LogEntry[] {
    return this.state.logs;
  }
}

export const archivist = new Archivist();

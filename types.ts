
export enum AgentSection {
  STRINGS = 'STRINGS', // Swarm (Logic/Fact)
  WINDS = 'WINDS',     // Collider (Creativity/Chaos)
  BRASS = 'BRASS',     // Adversarial (Critique)
  PERCUSSION = 'PERCUSSION' // Execution
}

export enum AgentRole {
  VIOLIN_1 = 'First Violin (Logic)',
  VIOLIN_2 = 'Second Violin (Nuance)',
  CELLO = 'Cello (Fact-Base)',
  OBOE = 'Oboe (The Anchor)',
  CLARINET = 'Clarinet (The Fracture)',
  FLUTE = 'Flute (The Alchemist)',
  TRUMPET = 'Trumpet (The Empiricist)',
  TUBA = 'Tuba (The Ethicist)',
  GUILD = 'Guild (Execution)'
}

export interface AgentConfig {
  id: string;
  role: AgentRole;
  section: AgentSection;
  model: string;
  systemPrompt: string;
  isActive: boolean;
  // Optional coordinates for visualization
  x?: number;
  y?: number;
}

export interface SymphonyScore {
  title: string;
  intent: string;
  entropy: number;
  breadth: number;
  agents: AgentConfig[];
  constraints: string[];
  version: string;
  timestamp: number;
  recommended_mode?: 'SWARM' | 'COLLIDER' | 'WEAVER';
}

export interface LogEntry {
  id: string;
  timestamp: number;
  agentId: string;
  section: AgentSection;
  message: string;
  type: 'info' | 'output' | 'error' | 'synthesis' | 'challenge' | 'fact';
}

export type AppMode = 'PREGAME' | 'CONFIG' | 'RUNNING' | 'FINISHED';

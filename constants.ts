
import { AgentConfig, AgentRole, AgentSection } from './types';

export const DEFAULT_AGENTS: AgentConfig[] = [
  // Strings (Logic & Fact)
  {
    id: 'str-1',
    role: AgentRole.VIOLIN_1,
    section: AgentSection.STRINGS,
    model: 'mistralai/Mistral-7B-Instruct-v0.3', // Logic specialist
    systemPrompt: 'You are the First Violin. Prioritize pure logic, structural integrity, and step-by-step reasoning. Ignore metaphor.',
    isActive: true,
  },
  {
    id: 'str-2',
    role: AgentRole.VIOLIN_2,
    section: AgentSection.STRINGS,
    model: 'microsoft/Phi-3-mini-4k-instruct', // Lightweight, high reasoning
    systemPrompt: 'You are the Second Violin. Analyze for nuance, emotional subtext, and ethical gray areas.',
    isActive: true,
  },
  {
    id: 'str-3',
    role: AgentRole.CELLO,
    section: AgentSection.STRINGS,
    model: 'google/gemma-1.1-7b-it', // Knowledgeable
    systemPrompt: 'You are the Cello. Provide grounded, verifiable facts to support the harmony. Cite sources.',
    isActive: true,
  },
  // Winds (Creativity & Chaos)
  {
    id: 'wnd-1',
    role: AgentRole.OBOE,
    section: AgentSection.WINDS,
    model: 'HuggingFaceH4/zephyr-7b-beta', // Good alignment, conversational
    systemPrompt: 'You are the Oboe (The Anchor). Argue from a materialist, reductionist, and skeptical perspective.',
    isActive: true,
  },
  {
    id: 'wnd-2',
    role: AgentRole.CLARINET,
    section: AgentSection.WINDS,
    model: 'mistralai/Mistral-7B-Instruct-v0.2', // Good creative output
    systemPrompt: 'You are the Clarinet (The Fracture). Argue from a mystical, holistic, and analogical perspective.',
    isActive: true,
  },
  {
    id: 'wnd-3',
    role: AgentRole.FLUTE,
    section: AgentSection.WINDS,
    model: 'google/gemma-7b-it', // Synthesizer
    systemPrompt: 'You are the Flute (The Alchemist). Synthesize the tension between Anchor and Fracture into a novel metaphor.',
    isActive: true,
  },
  // Brass (Adversarial)
  {
    id: 'brs-1',
    role: AgentRole.TRUMPET,
    section: AgentSection.BRASS,
    model: 'NousResearch/Hermes-2-Pro-Llama-3-8B', // Instruction following for critiques
    systemPrompt: 'You are the Trumpet (The Empiricist). Find historical precedents or data that disproves the current hypothesis.',
    isActive: true,
  },
  {
    id: 'brs-2',
    role: AgentRole.TUBA,
    section: AgentSection.BRASS,
    model: 'mistralai/Mistral-7B-Instruct-v0.3',
    systemPrompt: 'You are the Tuba (The Ethicist). Critique the solution based on the principles of non-maleficence and justice.',
    isActive: true,
  },
  // Percussion (Execution)
  {
    id: 'prc-1',
    role: AgentRole.GUILD,
    section: AgentSection.PERCUSSION,
    model: 'gemini-2.0-flash-exp', // Keep Conductor/Guild on Gemini for complex formatting if preferred, or switch to Mixtral
    systemPrompt: 'You are the Guild. Take the final synthesized thought and render it into a flawless, formatted artifact.',
    isActive: true,
  },
];

export const AVAILABLE_MODELS = [
  "mistralai/Mistral-7B-Instruct-v0.3",
  "microsoft/Phi-3-mini-4k-instruct",
  "google/gemma-1.1-7b-it",
  "HuggingFaceH4/zephyr-7b-beta",
  "NousResearch/Hermes-2-Pro-Llama-3-8B",
  "mistralai/Mixtral-8x7B-Instruct-v0.1",
  "gemini-2.0-flash-exp"
];

export const INITIAL_GREETING = "I am the Conductor. Describe your intent, and I will score the symphony.";

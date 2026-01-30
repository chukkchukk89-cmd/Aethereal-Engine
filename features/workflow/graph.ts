
import { StateGraph } from "./engine";
import { SymphonyScore, AgentSection, LogEntry, AgentConfig } from "../../types";
import { runStringAgent } from "../swarm/service";
import { runWindAgent } from "../winds/service";
import { runBrassAgent } from "../brass/service";
import { archivist } from "../../lib/memory/store";
import { vectorDb } from "../../lib/memory/vector";
import { callHuggingFace } from "../../services/huggingFaceService";

// --- State Definition ---
export interface AethelredState {
  score: SymphonyScore;
  logs: LogEntry[];
  artifact: string;
  activeSection: AgentSection | null;
  swarmReport: string | null;
  colliderTranscript: string | null;
  brassChallenge: string | null;
}

// --- Nodes ---

// 1. CONDUCTOR
const conductorNode = async (state: AethelredState) => {
  archivist.initSession(state.score);
  
  archivist.addLog({
    id: 'sys-start',
    timestamp: Date.now(),
    agentId: 'CONDUCTOR',
    section: AgentSection.PERCUSSION,
    message: `Orchestrating Symphony: "${state.score.title}"\nEntropy: ${state.score.entropy} | Breadth: ${state.score.breadth}`,
    type: 'info'
  });

  return { activeSection: null };
};

// 2. SWARM (Strings + RAG)
const swarmNode = async (state: AethelredState) => {
  const activeAgents = state.score.agents.filter(a => a.section === AgentSection.STRINGS && a.isActive);
  const results: string[] = [];

  archivist.addLog({
    id: `swarm-start-${Date.now()}`,
    timestamp: Date.now(),
    agentId: 'CONDUCTOR',
    section: AgentSection.STRINGS,
    message: "ACTIVATING SWARM: Analyzing constraints and facts...",
    type: 'info'
  });

  // 1. RAG Retrieval
  // Fetch relevant knowledge to inject into agents
  const contextDocs = await vectorDb.search(state.score.intent);
  const ragContext = contextDocs.length > 0 
    ? `\nRELEVANT KNOWLEDGE:\n${contextDocs.map(d => `- ${d.text}`).join('\n')}\n`
    : "";

  if (ragContext) {
      archivist.addLog({
        id: `rag-hit-${Date.now()}`,
        timestamp: Date.now(),
        agentId: 'LIBRARIAN',
        section: AgentSection.STRINGS,
        message: `Injected ${contextDocs.length} knowledge chunks into context.`,
        type: 'info'
      });
  }

  // 2. Run Agents Sequentially
  for (const agent of activeAgents) {
     const recentLogs = archivist.getContext(3);
     const fullContext = `${ragContext}\nRECENT LOGS:\n${recentLogs}`;
     
     archivist.addLog({
        id: `cue-${Date.now()}-${agent.id}`,
        timestamp: Date.now(),
        agentId: 'CONDUCTOR',
        section: AgentSection.STRINGS,
        message: `Cueing ${agent.role}...`,
        type: 'info'
     });

     try {
         const output = await runStringAgent(agent, state.score, fullContext);
         results.push(`${agent.role}: ${output}`);

         archivist.addLog({
            id: `log-${Date.now()}-${agent.id}`,
            timestamp: Date.now(),
            agentId: agent.role,
            section: AgentSection.STRINGS,
            message: output,
            type: 'output'
         });
     } catch (e) {
         console.error(`Agent ${agent.role} failed`, e);
     }
  }

  return { 
    swarmReport: results.join('\n\n'),
    activeSection: AgentSection.STRINGS
  };
};

// 3. COLLIDER (Winds)
const colliderNode = async (state: AethelredState) => {
  archivist.addLog({
    id: `collider-start-${Date.now()}`,
    timestamp: Date.now(),
    agentId: 'CONDUCTOR',
    section: AgentSection.WINDS,
    message: "ACTIVATING COLLIDER: Synthesizing friction...",
    type: 'info'
  });

  const activeAgents = state.score.agents.filter(a => a.section === AgentSection.WINDS && a.isActive);
  const frictionPoint = state.swarmReport 
    ? `Based on Swarm Analysis:\n${state.swarmReport.slice(0, 500)}...` 
    : `Primary Intent: ${state.score.intent}`;

  let synthesis = "";
  const debateOutputs: string[] = [];

  // Run Anchor & Fracture
  for (const agent of activeAgents) {
      if (agent.role.includes("Flute")) continue; // Skip Alchemist until after debate

      archivist.addLog({
        id: `cue-${Date.now()}-${agent.id}`,
        timestamp: Date.now(),
        agentId: 'CONDUCTOR',
        section: AgentSection.WINDS,
        message: `Cueing ${agent.role}...`,
        type: 'info'
      });

      try {
        const output = await runWindAgent(agent, state.score, frictionPoint);
        debateOutputs.push(`[${agent.role}]: ${output}`);

        archivist.addLog({
            id: `log-${Date.now()}-${agent.id}`,
            timestamp: Date.now(),
            agentId: agent.role,
            section: AgentSection.WINDS,
            message: output,
            type: 'output'
        });
      } catch (e) {
          console.error(e);
      }
  }

  // Run Alchemist (Synthesizer)
  const flutes = activeAgents.filter(a => a.role.includes("Flute"));
  const transcript = debateOutputs.join("\n\n");

  for (const flute of flutes) {
      archivist.addLog({
        id: `cue-${Date.now()}-${flute.id}`,
        timestamp: Date.now(),
        agentId: 'CONDUCTOR',
        section: AgentSection.WINDS,
        message: `Cueing ${flute.role} for Synthesis...`,
        type: 'info'
      });
      
      try {
        synthesis = await runWindAgent(flute, state.score, transcript);
        
        archivist.addLog({
            id: `log-${Date.now()}-${flute.id}`,
            timestamp: Date.now(),
            agentId: flute.role,
            section: AgentSection.WINDS,
            message: synthesis,
            type: 'synthesis'
        });
      } catch (e) {
          console.error(e);
      }
  }

  return { 
    colliderTranscript: synthesis || "Synthesis Failed",
    activeSection: AgentSection.WINDS
  };
};

// 4. BRASS (Adversarial)
const brassNode = async (state: AethelredState) => {
  archivist.addLog({
    id: `brass-start-${Date.now()}`,
    timestamp: Date.now(),
    agentId: 'CONDUCTOR',
    section: AgentSection.BRASS,
    message: "ACTIVATING BRASS: Stress testing hypothesis...",
    type: 'info'
  });

  const activeAgents = state.score.agents.filter(a => a.section === AgentSection.BRASS && a.isActive);
  const hypothesis = state.colliderTranscript || state.swarmReport || state.score.intent;
  const challenges: string[] = [];

  for (const agent of activeAgents) {
      archivist.addLog({
        id: `cue-${Date.now()}-${agent.id}`,
        timestamp: Date.now(),
        agentId: 'CONDUCTOR',
        section: AgentSection.BRASS,
        message: `Cueing ${agent.role}...`,
        type: 'info'
      });

      try {
        const output = await runBrassAgent(agent, state.score, hypothesis);
        challenges.push(`${agent.role}: ${output}`);

        archivist.addLog({
            id: `log-${Date.now()}-${agent.id}`,
            timestamp: Date.now(),
            agentId: agent.role,
            section: AgentSection.BRASS,
            message: output,
            type: 'challenge'
        });
      } catch (e) {
          console.error(e);
      }
  }

  return { 
    brassChallenge: challenges.join("\n\n"),
    activeSection: AgentSection.BRASS
  };
};

// 5. PERCUSSION (Guild/Execution)
const percussionNode = async (state: AethelredState) => {
  archivist.addLog({
    id: `perc-start-${Date.now()}`,
    timestamp: Date.now(),
    agentId: 'CONDUCTOR',
    section: AgentSection.PERCUSSION,
    message: "ACTIVATING GUILD: Rendering final artifact...",
    type: 'info'
  });

  const activeAgents = state.score.agents.filter(a => a.section === AgentSection.PERCUSSION && a.isActive);
  
  const context = `
    INTENT: ${state.score.intent}
    
    KEY INSIGHTS:
    ${state.colliderTranscript}
    
    CRITICAL CHALLENGES:
    ${state.brassChallenge}
  `;

  let artifact = "Generation Failed";

  // Use generic HF call for the final render, as Guild logic is simple
  for (const agent of activeAgents) {
       try {
           artifact = await callHuggingFace(agent.model, `Generate the final artifact based on insights and challenges.\n${context}`, agent.systemPrompt);
           
           archivist.addLog({
            id: `log-${Date.now()}-${agent.id}`,
            timestamp: Date.now(),
            agentId: agent.role,
            section: AgentSection.PERCUSSION,
            message: "Artifact Rendered.",
            type: 'output'
           });
       } catch (e) {
           console.error(e);
       }
  }

  return { 
    artifact: artifact,
    activeSection: AgentSection.PERCUSSION
  };
};

// --- Graph Construction ---

const routeAfterConductor = (state: AethelredState) => {
  const { entropy } = state.score;
  return entropy > 80 ? 'COLLIDER' : 'SWARM';
};

const routeAfterSwarm = (state: AethelredState) => {
  const { entropy } = state.score;
  return entropy < 20 ? 'BRASS' : 'COLLIDER';
};

export const buildAethelredGraph = () => {
  const workflow = new StateGraph<AethelredState>();

  workflow.addNode("CONDUCTOR", conductorNode);
  workflow.addNode("SWARM", swarmNode);
  workflow.addNode("COLLIDER", colliderNode);
  workflow.addNode("BRASS", brassNode);
  workflow.addNode("PERCUSSION", percussionNode);

  workflow.setEntryPoint("CONDUCTOR");

  workflow.addConditionalEdge("CONDUCTOR", routeAfterConductor);
  workflow.addConditionalEdge("SWARM", routeAfterSwarm);
  
  workflow.addEdge("COLLIDER", "BRASS");
  workflow.addEdge("BRASS", "PERCUSSION");
  workflow.addEdge("PERCUSSION", "__END__");

  return workflow.compile();
};

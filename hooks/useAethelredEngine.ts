
import { useState, useRef, useCallback, useEffect } from 'react';
import { SymphonyScore, LogEntry, AgentSection } from '../types';
import { archivist } from '../lib/memory/store';

export const useAethelredEngine = (score: SymphonyScore) => {
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [activeSection, setActiveSection] = useState<AgentSection | null>(null);
  const [artifact, setArtifact] = useState<string>("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  // Hydration Logic
  useEffect(() => {
    const savedSessionId = localStorage.getItem('aethelred_session_id');
    if (savedSessionId && !sessionId) {
        setSessionId(savedSessionId);
        // Fetch history
        fetch(`/api/session/${savedSessionId}/history`)
            .then(res => res.json())
            .then(data => {
                if (data.history) {
                    const hydratedLogs = data.history.map((msg: any) => ({
                        id: `hist-${msg.timestamp}`,
                        timestamp: msg.timestamp * 1000,
                        agentId: msg.sender.toUpperCase(),
                        section: AgentSection.PERCUSSION, // Default fallback, refinement possible
                        message: msg.content,
                        type: msg.message_type === 'thought' ? 'info' : 
                              msg.message_type === 'fact' ? 'fact' :
                              msg.message_type === 'challenge' ? 'challenge' :
                              msg.message_type === 'synthesis' ? 'synthesis' : 'output'
                    }));
                    setLogs(hydratedLogs);
                    // Check if finished? We assume running if rehydrated until event stream says otherwise
                    setIsRunning(true);
                    
                    // Check for artifact
                    const lastSynthesis = hydratedLogs.find((l: any) => l.type === 'synthesis');
                    if (lastSynthesis) setArtifact(lastSynthesis.message);
                }
            })
            .catch(err => {
                console.warn("Failed to hydrate session", err);
                // Fix: Clear storage if session is dead to prevent infinite loop
                localStorage.removeItem('aethelred_session_id');
                setSessionId(null);
            });
    }
  }, []); // Run once on mount
  
  const start = useCallback(async () => {
    if (isRunning || isStarting) return;

    setIsStarting(true);
    setLogs([]);
    setArtifact("");
    setActiveSection(null);
    
    try {
        const response = await fetch('/api/workflow/start_stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(score)
        });

        if (!response.ok) throw new Error("Failed to start workflow");

        const data = await response.json();
        setSessionId(data.session_id);
        localStorage.setItem('aethelred_session_id', data.session_id); // Save for hydration
        
        archivist.initSession(score);
        setIsRunning(true);
    } catch (e) {
        console.error("Workflow start failed", e);
    } finally {
        setIsStarting(false);
    }
  }, [score, isRunning, isStarting]);

  useEffect(() => {
    if (!sessionId || !isRunning) return;

    const eventSource = new EventSource(`/api/stream/log?session_id=${sessionId}`);

    eventSource.addEventListener('log', (event) => {
        try {
            const data = JSON.parse(event.data);
            const logEntry: LogEntry = {
                id: data.id || `log-${Date.now()}`,
                timestamp: data.timestamp ? data.timestamp * 1000 : Date.now(),
                agentId: data.sender.toUpperCase(),
                section: (data.section || 'PERCUSSION') as AgentSection,
                message: data.content,
                type: data.message_type === 'thought' ? 'info' : 
                      data.message_type === 'fact' ? 'fact' :
                      data.message_type === 'challenge' ? 'challenge' :
                      data.message_type === 'synthesis' ? 'synthesis' : 'output'
            };
            
            setLogs(prev => [...prev, logEntry]);
            
            // Track active section for graph/UI highlights
            const sender = data.sender.toLowerCase();
            if (sender.includes("swarm") || sender.includes("pedant")) setActiveSection(AgentSection.STRINGS);
            else if (sender.includes("winds") || sender.includes("anchor") || sender.includes("fracture")) setActiveSection(AgentSection.WINDS);
            else if (sender.includes("brass") || sender.includes("ethicist")) setActiveSection(AgentSection.BRASS);
            else setActiveSection(AgentSection.PERCUSSION);

            // Capture Final Synthesis
            if (data.message_type === 'synthesis') {
                setArtifact(data.content);
            }
        } catch (e) {
            console.error("Log parse error", e);
        }
    });

    eventSource.addEventListener('control', (event) => {
        if (event.data === '[DONE]' || event.data === '__DONE__') {
            setIsRunning(false);
            eventSource.close();
        }
    });

    eventSource.onerror = () => {
        setIsRunning(false);
        eventSource.close();
    };

    return () => eventSource.close();
  }, [sessionId, isRunning]);

  const stop = useCallback(() => setIsRunning(false), []);

  const pause = useCallback(async () => {
    if(sessionId) await fetch('/api/workflow/pause', { 
        method: 'POST', 
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ session_id: sessionId })
    });
  }, [sessionId]);

  const resume = useCallback(async () => {
    if(sessionId) await fetch('/api/workflow/resume', { 
        method: 'POST', 
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ session_id: sessionId })
    });
  }, [sessionId]);

  const forceSynthesis = useCallback(async () => {
    if(sessionId) await fetch('/api/workflow/force_synthesis', { 
        method: 'POST', 
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ session_id: sessionId })
    });
  }, [sessionId]);

  const refineArtifact = useCallback(async (text: string, instruction: string): Promise<string> => {
      const response = await fetch('/api/workflow/refine', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ artifact: text, instruction })
      });
      const data = await response.json();
      return data.refined_artifact;
  }, []);

  return { 
    start, stop, pause, resume, forceSynthesis, refineArtifact,
    isRunning, isStarting, logs, activeSection, artifact, sessionId 
  };
};

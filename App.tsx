
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AgentConfig, SymphonyScore, AppMode, AgentSection } from './types';
import { DEFAULT_AGENTS } from './constants';
import { TerminalLog } from './components/TerminalLog';
import { PregameChat } from './components/pregame-chat';
import { ExecutionLog } from './components/execution-log';
import { AgentGraph } from './components/agent-graph';
import { PostExecutionStudio } from './components/post-execution-studio';
import AgentManagementDrawer from './components/AgentManagementDrawer';

// UI Components
import { Button } from './components/ui/button';
import { Slider } from './components/ui/slider';
import { Card } from './components/ui/card';
import { Badge } from './components/ui/badge';

import { archivist } from './lib/memory/store';
import { useAethelredEngine } from './hooks/useAethelredEngine';

import { 
  Play, Pause, RotateCcw, MessageSquare, Terminal, 
  Upload, FileText, Settings, AlertTriangle, Network, 
  Cpu, FastForward, Loader2, CheckCircle2, XCircle,
  LayoutDashboard, List, PlayCircle, Database, Sparkles
} from 'lucide-react';

interface FileUploadState {
  name: string;
  status: 'uploading' | 'success' | 'error';
  preview?: string;
}

type MobileTab = 'CONSOLE' | 'STAGE' | 'DIRECTOR';

export default function App() {
  const [mode, setMode] = useState<AppMode>('PREGAME');
  const [isPaused, setIsPaused] = useState(false);
  const [showAgentDrawer, setShowAgentDrawer] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('CONSOLE');
  const [fileQueue, setFileQueue] = useState<FileUploadState[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [score, setScore] = useState<SymphonyScore>({
    title: "Untitled",
    intent: "",
    entropy: 50,
    breadth: 50,
    agents: [],
    constraints: [],
    version: "0.0.0",
    timestamp: 0
  });

  const { 
    start, stop, pause, resume, forceSynthesis, refineArtifact,
    isRunning, isStarting, logs, activeSection, artifact, sessionId 
  } = useAethelredEngine(score);

  const handleToggleAgent = (agent: AgentConfig) => {
      setScore(prev => {
          const exists = prev.agents.some(a => a.id === agent.id);
          if (exists) {
            // Deactivate agent
            return { ...prev, agents: prev.agents.map(a => a.id === agent.id ? { ...a, isActive: false } : a) };
          } else {
            // Activate agent
            const agentInList = prev.agents.find(a => a.id === agent.id);
            if (agentInList) {
              return { ...prev, agents: prev.agents.map(a => a.id === agent.id ? { ...a, isActive: true } : a) };
            } else {
              // Add and activate agent
              return { ...prev, agents: [...prev.agents, { ...agent, isActive: true }] };
            }
          }
      });
  };

    const handleCastAgents = async (intent: string) => {
        try {
            const response = await fetch('http://localhost:8000/api/cast-agents', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ intent: intent })
            });
            if (!response.ok) {
                throw new Error('Failed to cast agents');
            }
            const castedAgents: AgentConfig[] = await response.json();
            setScore(prev => ({ ...prev, agents: castedAgents }));
        } catch (error) {
            console.error("Failed to cast agents:", error);
            // Fallback to default agents if casting fails
            setScore(prev => ({ ...prev, agents: DEFAULT_AGENTS }));
        }
    };

  const intentConfidence = useMemo(() => {
    if (!score.intent || mode === 'PREGAME') return 0;
    const base = 75;
    const complexityBonus = Math.min(score.intent.split(' ').length * 2, 15);
    const agentBonus = (score.agents.filter(a => a.isActive).length / 13) * 10;
    return Math.floor(base + complexityBonus + agentBonus);
  }, [score.intent, score.agents, mode]);

  useEffect(() => {
    if (artifact && isRunning && mode === 'RUNNING') {
        setMode('FINISHED');
    }
  }, [artifact, isRunning, mode]);

  const handleScoreFinalized = (newScore: SymphonyScore) => {
    setScore({
        ...newScore,
        agents: newScore.agents.length > 0 ? newScore.agents as AgentConfig[] : DEFAULT_AGENTS
    });
    setMode('CONFIG');
    setShowAgentDrawer(true);
    if (window.innerWidth < 768) {
      setActiveMobileTab('STAGE');
    }
  };

  const handleStart = () => {
    setMode('RUNNING');
    start();
  };

  const handleStop = () => {
    stop();
    setIsPaused(false);
    setMode('CONFIG');
  };
  
  const togglePause = () => {
    if (isPaused) { resume(); setIsPaused(false); }
    else { pause(); setIsPaused(true); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const newFiles: File[] = Array.from(e.target.files);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFileQueue(prev => [...prev, ...newFiles.map(f => ({ name: f.name, status: 'uploading' as const }))]);

    for (const file of newFiles) {
        try {
            const formData = new FormData();
            formData.append('file', file);
            const response = await fetch('/upload', { method: 'POST', body: formData });
            if (!response.ok) throw new Error();
            const result = await response.json();
            archivist.addFact(`Ingested: ${result.filename}`, "User Upload", 1.0);
            setFileQueue(prev => prev.map(f => f.name === file.name ? { ...f, status: 'success' } : f));
        } catch {
            setFileQueue(prev => prev.map(f => f.name === file.name ? { ...f, status: 'error' } : f));
        }
    }
  };

  const handleReset = () => {
      setMode('PREGAME');
      setScore({ title: "Untitled", intent: "", entropy: 50, breadth: 50, agents: [], constraints: [], version: "0.0.0", timestamp: 0 });
      setFileQueue([]);
      setActiveMobileTab('CONSOLE');
  };

  return (
    <div className="h-screen w-screen bg-[#09090b] text-zinc-100 font-sans overflow-hidden flex flex-col">
      <header className="h-12 border-b border-zinc-800 bg-zinc-900/50 flex items-center justify-between px-4 shrink-0 relative z-20">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-emerald-500 rounded-sm shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
          <span className="font-mono font-bold text-sm tracking-widest text-zinc-200">AETHELRED ENGINE</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono text-zinc-500">
          <button 
            onClick={() => setShowAgentDrawer(!showAgentDrawer)}
            className={`flex items-center gap-2 px-3 py-1 rounded transition-colors ${showAgentDrawer ? 'bg-emerald-950/30 text-emerald-400' : 'hover:text-zinc-300'}`}
          >
            <Database size={14} /> <span>AGENT NEXUS</span>
          </button>
          <span className="border-l border-zinc-800 h-4"></span>
          <span>MODE: <span className="text-zinc-200 uppercase">{mode}</span></span>
        </div>
      </header>

      <AgentManagementDrawer
        isOpen={showAgentDrawer}
        onClose={() => setShowAgentDrawer(false)}
        activeAgents={score.agents.filter(a => a.isActive)}
        onToggleAgent={handleToggleAgent}
        onUpdateAgents={(updatedAgents) => setScore(prev => ({ ...prev, agents: updatedAgents }))}
        onCastAgents={() => handleCastAgents(score.intent)}
        intent={score.intent}
      />

      <div className="flex flex-1 overflow-hidden relative flex-col md:flex-row">
        {mode === 'FINISHED' ? (
             <div className="w-full h-full animate-in fade-in duration-500 z-50 bg-[#09090b]">
                 <PostExecutionStudio 
                    initialArtifact={artifact} 
                    onChallenge={(a) => { setScore({...score, intent: `Audit: ${a.slice(0,40)}`}); setMode('RUNNING'); start(); }} 
                    onRefine={refineArtifact} 
                    onReset={handleReset} 
                 />
             </div>
        ) : (
        <>
            <div className={`${activeMobileTab === 'CONSOLE' ? 'flex' : 'hidden'} md:flex w-full md:w-1/4 md:min-w-[300px] flex-col border-r border-zinc-800 bg-zinc-950/30`}>
              <div className="p-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/20">
                  <h3 className="font-mono text-xs font-bold uppercase text-zinc-400 flex items-center gap-2">
                    <Terminal size={14} /> The Console
                  </h3>
                  <button
                    onClick={() => setShowAgentDrawer(true)}
                    className="flex items-center gap-2 text-sm text-purple-400"
                  >
                    <Sparkles size={16} />
                    <span>Agent Casting</span>
                  </button>
              </div>
              <div className="flex-1 overflow-hidden relative flex flex-col">
                  <PregameChat onFinalize={handleScoreFinalized} />
              </div>
              <div className="p-4 border-t border-zinc-800 bg-zinc-900/10 flex flex-col gap-3">
                  <div onClick={() => fileInputRef.current?.click()} className="flex items-center justify-center w-full h-12 border border-dashed border-zinc-700 rounded hover:bg-zinc-800/50 cursor-pointer relative group">
                      <input ref={fileInputRef} type="file" className="absolute w-1 h-1 opacity-0 pointer-events-none" onChange={handleFileUpload} multiple accept=".txt,.md,.json,.pdf,.docx" />
                      <div className="flex items-center gap-2 text-zinc-500 group-hover:text-zinc-300 text-xs font-mono uppercase"><Upload size={14} /><span>Ingest Knowledge</span></div>
                  </div>
                  {fileQueue.length > 0 && (
                      <div className="flex flex-col gap-2 max-h-[100px] overflow-y-auto">
                          {fileQueue.map((f, i) => (
                            <div key={i} className="flex items-center justify-between bg-zinc-900/50 p-2 rounded border border-zinc-800/50">
                              <span className="text-[10px] font-mono text-zinc-300 truncate">{f.name}</span>
                              {f.status === 'uploading' ? <Loader2 size={10} className="animate-spin text-emerald-500" /> : <CheckCircle2 size={10} className="text-emerald-500" />}
                            </div>
                          ))}
                      </div>
                  )}
              </div>
            </div>

            <div className={`${activeMobileTab === 'STAGE' ? 'flex' : 'hidden'} md:flex flex-1 md:min-w-[400px] flex-col bg-black relative`}>
              <div className="h-16 border-b border-zinc-800 bg-zinc-900/10 flex items-center justify-between px-6 shrink-0 relative overflow-hidden">
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-zinc-800 overflow-hidden">
                      <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${score.entropy}%`, opacity: isRunning ? 1 : 0.3 }} />
                  </div>
                  <div className="flex items-center gap-4 w-1/2">
                      <div className="flex flex-col w-full">
                          <div className="flex justify-between text-[10px] font-mono uppercase text-zinc-500 mb-1">
                              <span>Order</span>
                              <span>Chaos</span>
                          </div>
                          <Slider value={score.entropy} min={0} max={100} onChange={(e) => setScore({...score, entropy: parseInt(e.target.value)})} className="w-full" />
                      </div>
                  </div>
                  <div className="flex items-center gap-2">
                      {isRunning && (
                          <><Button variant={isPaused ? "default" : "secondary"} size="sm" onClick={togglePause}>{isPaused ? <Play size={14} /> : <Pause size={14} />}</Button>
                          <Button variant="destructive" size="sm" onClick={forceSynthesis} className="bg-purple-900/40 text-purple-200 border border-purple-500/20 px-3"><FastForward size={14} className="mr-2"/> Synth</Button></>
                      )}
                      <Button 
                        variant={isRunning ? "destructive" : "default"} 
                        size="sm" 
                        onClick={isRunning ? handleStop : handleStart} 
                        disabled={mode === 'PREGAME' || isStarting}
                        className="min-w-[80px]"
                      >
                        {isStarting ? <Loader2 size={14} className="animate-spin" /> : isRunning ? "Halt" : <><Play size={14} className="mr-2"/> Execute</>}
                      </Button>
                  </div>
              </div>
              <div className="flex-1 overflow-hidden relative flex flex-col p-4">
                  <ExecutionLog sessionId={sessionId} />
                  {mode !== 'RUNNING' && !isRunning && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                          <div className="text-center"><Cpu size={64} className="mx-auto mb-4" /><h2 className="text-2xl font-display">Neural Grid IDLE</h2></div>
                      </div>
                  )}
              </div>
            </div>

            <div className={`${activeMobileTab === 'DIRECTOR' ? 'flex' : 'hidden'} md:flex w-full md:w-1/4 md:min-w-[300px] flex-col bg-zinc-950/30 border-l border-zinc-800`}>
              <div className="h-1/3 border-b border-zinc-800 relative flex flex-col">
                  <div className="absolute top-2 left-2 z-10 font-mono text-[10px] uppercase text-zinc-500 flex items-center gap-1"><Network size={10} /> Active Topography</div>
                  <AgentGraph sessionId={sessionId} />
              </div>
              <div className="p-4 border-b border-zinc-800 bg-zinc-900/10 space-y-4">
                  <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-zinc-500 uppercase">Engine State</span>
                      <Badge variant={isRunning ? "outline" : "secondary"} className={isRunning ? "animate-pulse" : ""}>{isRunning ? (isPaused ? 'PAUSED' : 'RUNNING') : 'IDLE'}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                      <Card className="p-2 border-zinc-800 bg-transparent">
                          <div className="text-[10px] text-zinc-500 mb-1">Intent Confidence</div>
                          <div className={`text-lg font-display transition-colors ${intentConfidence === 0 ? 'text-zinc-700' : 'text-zinc-200'}`}>
                            {mode === 'PREGAME' ? '--' : `${intentConfidence}%`}
                          </div>
                      </Card>
                      <Card className="p-2 border-zinc-800 bg-transparent">
                          <div className="text-[10px] text-zinc-500 mb-1">Active Agents</div>
                          <div className="text-lg font-display text-zinc-200">{score.agents.filter(a => a.isActive).length}</div>
                      </Card>
                  </div>
              </div>
              <div className="flex-1 overflow-y-auto p-4 text-[10px] font-mono text-zinc-600">
                  <div className="uppercase mb-2 border-b border-zinc-800 pb-1">Telemetry</div>
                  {isRunning ? "Receiving real-time updates..." : "Engine dormant."}
              </div>
            </div>

            <div className="md:hidden h-16 bg-zinc-950 border-t border-zinc-800 flex items-center justify-around z-50">
                <button onClick={() => setActiveMobileTab('CONSOLE')} className={`flex flex-col items-center p-2 ${activeMobileTab === 'CONSOLE' ? 'text-emerald-400' : 'text-zinc-500'}`}><List size={20} /><span className="text-[10px]">Console</span></button>
                <button onClick={() => setActiveMobileTab('STAGE')} className={`flex flex-col items-center p-2 ${activeMobileTab === 'STAGE' ? 'text-emerald-400' : 'text-zinc-500'}`}><PlayCircle size={20} /><span className="text-[10px]">Stage</span></button>
                <button onClick={() => setActiveMobileTab('DIRECTOR')} className={`flex flex-col items-center p-2 ${activeMobileTab === 'DIRECTOR' ? 'text-emerald-400' : 'text-zinc-500'}`}><LayoutDashboard size={20} /><span className="text-[10px]">Director</span></button>
            </div>
        </>
        )}
      </div>
    </div>
  );
}

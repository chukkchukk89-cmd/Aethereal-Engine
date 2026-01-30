import React, { useEffect, useRef, useState } from 'react';
import { ScrollArea } from './ui/scroll-area';
import { 
  Terminal, AlertCircle, Info, BrainCircuit, CheckCircle2, MessageSquare
} from 'lucide-react';

interface LogMessage {
  id: string;
  timestamp: number;
  sender: string;
  content: string;
  message_type: 'thought' | 'fact' | 'challenge' | 'synthesis';
}

interface ExecutionLogProps {
  sessionId: string | null;
}

export const ExecutionLog: React.FC<ExecutionLogProps> = ({ sessionId }) => {
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionId) return;

    setLogs([]); // Clear on new session
    const eventSource = new EventSource(`http://localhost:8000/api/stream/log?session_id=${sessionId}`);

    eventSource.addEventListener('log', (event) => {
      try {
        const data = JSON.parse(event.data);
        // Map backend AgentMessage to local format if strictly needed, 
        // but it mostly matches. 
        setLogs(prev => [...prev, data]);
      } catch (e) {
        console.error("Failed to parse log event", e);
      }
    });

    eventSource.addEventListener('control', (event) => {
        if (event.data === '[DONE]') {
            eventSource.close();
        }
    });

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getIcon = (type: string) => {
    switch(type) {
      case 'challenge': return <AlertCircle className="text-amber-500" size={14} />;
      case 'fact': return <CheckCircle2 className="text-blue-500" size={14} />;
      case 'synthesis': return <BrainCircuit className="text-purple-500" size={14} />;
      default: return <MessageSquare className="text-zinc-500" size={14} />;
    }
  };

  const getSenderColor = (sender: string) => {
    if (sender.includes("swarm") || sender.includes("pedant")) return "text-blue-400";
    if (sender.includes("winds") || sender.includes("anchor")) return "text-purple-400";
    if (sender.includes("brass") || sender.includes("ethicist")) return "text-amber-400";
    if (sender.includes("conductor")) return "text-emerald-400";
    return "text-zinc-400";
  };

  return (
    <div className="h-full flex flex-col bg-zinc-950/50 rounded-lg border border-zinc-800 overflow-hidden font-mono text-xs">
      <div className="p-2 border-b border-zinc-800 bg-zinc-900/50 flex items-center gap-2 text-zinc-400">
        <Terminal size={14} />
        <span className="uppercase tracking-wider font-bold">Execution Stream</span>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {logs.length === 0 && (
          <div className="text-zinc-600 italic text-center mt-10">Waiting for signal...</div>
        )}
        
        {logs.map((log, idx) => (
          <div key={idx} className="flex gap-3 animate-in fade-in slide-in-from-left-2 duration-300">
            <span className="text-zinc-600 shrink-0 tabular-nums">
              [{new Date(log.timestamp * 1000).toLocaleTimeString([], { hour12: false, hour:'2-digit', minute:'2-digit', second:'2-digit' })}]
            </span>
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {getIcon(log.message_type)}
                <span className={`font-bold uppercase tracking-wider ${getSenderColor(log.sender)}`}>
                  {log.sender}
                </span>
              </div>
              <p className="text-zinc-300 whitespace-pre-wrap leading-relaxed pl-6 border-l border-zinc-800">
                {log.content}
              </p>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};

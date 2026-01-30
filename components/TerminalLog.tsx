import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { LogEntry, AgentSection } from '../types';
import { AlertTriangle } from 'lucide-react';

interface TerminalLogProps {
  logs: LogEntry[];
}

const sectionColors = {
  [AgentSection.STRINGS]: 'text-blue-400',
  [AgentSection.WINDS]: 'text-purple-400',
  [AgentSection.BRASS]: 'text-amber-400',
  [AgentSection.PERCUSSION]: 'text-emerald-400',
};

// Lightweight Error Boundary for Markdown
class MarkdownErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: any) { console.error("Markdown Render Error:", error); }
  render() {
    if (this.state.hasError) {
      return <div className="text-red-400 text-xs flex items-center gap-1"><AlertTriangle size={12}/> [Render Error: Malformed Markdown]</div>;
    }
    return this.props.children;
  }
}

export const TerminalLog: React.FC<TerminalLogProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  // Sticky Scroll Logic
  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    // If user is within 50px of bottom, sticky is ON. Else OFF.
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    setShouldAutoScroll(isAtBottom);
  };

  useEffect(() => {
    if (shouldAutoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, shouldAutoScroll]);

  return (
    <div 
      ref={containerRef}
      onScroll={handleScroll}
      className="font-mono text-xs md:text-sm p-4 h-full overflow-y-auto space-y-3 bg-black/50 rounded-lg border border-white/10"
    >
      {logs.length === 0 && <div className="text-white/30 italic text-center mt-10">Waiting for Conductor signal...</div>}
      {logs.map((log) => (
        <div key={log.id} className="flex gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <span className="text-white/30 shrink-0">
            [{new Date(log.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}]
          </span>
          <div className="flex flex-col gap-1 w-full min-w-0">
            <span className={`font-bold uppercase tracking-wider ${sectionColors[log.section] || 'text-white/70'}`}>
              {log.agentId}
            </span>
            <div className="text-white/80 leading-relaxed prose prose-invert prose-p:my-1 prose-pre:bg-white/10 prose-pre:p-2 prose-pre:rounded max-w-none">
                <MarkdownErrorBoundary>
                  <ReactMarkdown>{log.message}</ReactMarkdown>
                </MarkdownErrorBoundary>
            </div>
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};
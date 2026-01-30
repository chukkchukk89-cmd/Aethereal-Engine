import React from 'react';
import { AgentConfig, AgentSection } from '../types';
import { Edit2, RefreshCw, Cpu } from 'lucide-react';

interface AgentCardProps {
  agent: AgentConfig;
  onUpdate: (updated: AgentConfig) => void;
  className?: string;
}

const sectionColors = {
  [AgentSection.STRINGS]: 'border-blue-500/30 bg-blue-900/10 text-blue-200',
  [AgentSection.WINDS]: 'border-purple-500/30 bg-purple-900/10 text-purple-200',
  [AgentSection.BRASS]: 'border-amber-500/30 bg-amber-900/10 text-amber-200',
  [AgentSection.PERCUSSION]: 'border-emerald-500/30 bg-emerald-900/10 text-emerald-200',
};

export const AgentCard: React.FC<AgentCardProps> = ({ agent, onUpdate, className }) => {
  const [isEditing, setIsEditing] = React.useState(false);
  const [prompt, setPrompt] = React.useState(agent.systemPrompt);

  const handleSave = () => {
    onUpdate({ ...agent, systemPrompt: prompt });
    setIsEditing(false);
  };

  return (
    <div className={`relative p-4 rounded-lg border backdrop-blur-sm transition-all hover:border-opacity-50 ${sectionColors[agent.section]} ${className}`}>
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center gap-2">
          <Cpu size={16} className="opacity-70" />
          <h4 className="font-mono text-sm font-bold uppercase tracking-wider">{agent.role}</h4>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setIsEditing(!isEditing)} 
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Edit Prompt"
          >
            <Edit2 size={14} />
          </button>
        </div>
      </div>
      
      <div className="text-xs opacity-60 font-mono mb-3 flex items-center gap-2">
        <span className="bg-white/10 px-1.5 py-0.5 rounded text-[10px]">{agent.model}</span>
        <span>{agent.section}</span>
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full bg-black/40 border border-white/20 rounded p-2 text-xs font-mono h-24 focus:outline-none focus:border-white/50"
          />
          <button 
            onClick={handleSave}
            className="text-xs bg-white/10 hover:bg-white/20 px-3 py-1 rounded w-full transition-colors"
          >
            Save Configuration
          </button>
        </div>
      ) : (
        <p className="text-xs leading-relaxed opacity-80 line-clamp-3">
          {agent.systemPrompt}
        </p>
      )}
    </div>
  );
};

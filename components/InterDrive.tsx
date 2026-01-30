import React, { useState, useEffect } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { 
  Database, UserPlus, Trash2, CheckCircle2, Circle, 
  Library, Box, PlusCircle, Save, ChevronLeft, Sparkles 
} from 'lucide-react';
import { AgentConfig, AgentSection } from '../types';

interface InterDriveProps {
  activeAgents: AgentConfig[];
  onToggleAgent: (agent: AgentConfig) => void;
  isOpen: boolean;
  onClose: () => void;
}

type InterDriveTab = 'LIBRARY' | 'ARCHIVE' | 'FORGE';

export const InterDrive: React.FC<InterDriveProps> = ({ 
  activeAgents, 
  onToggleAgent,
  isOpen,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<InterDriveTab>('LIBRARY');
  const [library, setLibrary] = useState<AgentConfig[]>([]);
  const [loading, setLoading] = useState(true);

  // Forge State
  const [newAgent, setNewAgent] = useState<Partial<AgentConfig>>({
    role: '',
    systemPrompt: '',
    section: AgentSection.STRINGS,
    model: 'mistralai/Mistral-7B-Instruct-v0.3'
  });

  const fetchLibrary = async () => {
    try {
      const res = await fetch('/api/interdrive');
      const data = await res.json();
      const mapped = data.agents.map((a: any) => ({
          id: a.id,
          role: a.role,
          section: a.section as AgentSection,
          model: a.model,
          systemPrompt: a.system_prompt,
          isActive: activeAgents.some(aa => aa.id === a.id)
      }));
      setLibrary(mapped);
    } catch (e) {
      console.error("Failed to load InterDrive", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) fetchLibrary();
  }, [isOpen, activeAgents]);

  const handleCreateAgent = async () => {
      if (!newAgent.role || !newAgent.systemPrompt) return;
      const agentToSave = {
          ...newAgent,
          id: `custom_${Date.now()}`,
          isActive: false
      } as AgentConfig;

      try {
          await fetch('/api/interdrive', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(agentToSave)
          });
          setNewAgent({ role: '', systemPrompt: '', section: AgentSection.STRINGS, model: 'mistralai/Mistral-7B-Instruct-v0.3' });
          fetchLibrary();
          setActiveTab('ARCHIVE');
      } catch (e) {
          console.error(e);
      }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-80 bg-zinc-950 border-l border-zinc-800 shadow-2xl z-50 flex flex-col animate-in slide-in-from-right duration-300">
      
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 bg-zinc-900/50">
        <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-sm uppercase tracking-widest">
            <Database size={16} /> InterDrive
            </div>
            <button onClick={onClose} className="text-zinc-500 hover:text-white">✕</button>
        </div>
        
        {/* Tab Navigation */}
        <div className="flex gap-1 bg-black/40 p-1 rounded-lg border border-zinc-800/50">
            {[
                { id: 'LIBRARY', icon: Library, label: 'Active' },
                { id: 'ARCHIVE', icon: Box, label: 'Archive' },
                { id: 'FORGE', icon: PlusCircle, label: 'Forge' }
            ].map(tab => (
                <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as InterDriveTab)}
                    className={`flex-1 flex flex-col items-center py-1.5 rounded transition-all ${activeTab === tab.id ? 'bg-zinc-800 text-emerald-400 shadow-inner' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                    <tab.icon size={14} />
                    <span className="text-[9px] uppercase font-bold mt-1">{tab.label}</span>
                </button>
            ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto relative">
        
        {/* --- LIBRARY VIEW (Active in Symphony) --- */}
        {activeTab === 'LIBRARY' && (
            <div className="p-4 space-y-3 animate-in fade-in duration-300">
                <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter mb-2">Current Symphony Roster</p>
                {activeAgents.length === 0 ? (
                    <div className="text-center py-10 text-zinc-700 text-xs italic">No agents deployed.</div>
                ) : (
                    activeAgents.map(agent => (
                        <Card key={agent.id} className="p-3 border-emerald-500/20 bg-emerald-500/5 group relative">
                            <div className="flex justify-between items-start">
                                <span className="text-[9px] font-mono text-emerald-600 uppercase tracking-widest">{agent.section}</span>
                                <CheckCircle2 size={12} className="text-emerald-500" />
                            </div>
                            <div className="text-sm font-bold text-zinc-200">{agent.role}</div>
                            <button 
                                onClick={() => onToggleAgent(agent)}
                                className="mt-2 text-[10px] text-zinc-500 hover:text-red-400 font-mono uppercase"
                            >
                                [ Recall Agent ]
                            </button>
                        </Card>
                    ))
                )}
            </div>
        )}

        {/* --- ARCHIVE VIEW (Persistent Library) --- */}
        {activeTab === 'ARCHIVE' && (
            <div className="p-4 space-y-3 animate-in fade-in duration-300">
                <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter mb-2">Cognitive Artifacts</p>
                {library.map((agent) => {
                    const isActive = activeAgents.some(a => a.id === agent.id);
                    return (
                        <Card 
                            key={agent.id}
                            className={`p-3 border-zinc-800 bg-black/40 hover:border-emerald-500/30 transition-all cursor-pointer group ${isActive ? 'opacity-40 grayscale' : ''}`}
                            onClick={() => !isActive && onToggleAgent(agent)}
                        >
                            <div className="flex justify-between items-start">
                                <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">{agent.section}</span>
                                {isActive ? <CheckCircle2 size={12} className="text-emerald-500" /> : <Circle size={12} className="text-zinc-800" />}
                            </div>
                            <div className="text-sm font-bold text-zinc-300">{agent.role}</div>
                            <p className="text-[10px] text-zinc-600 line-clamp-2 mt-1 italic">"{agent.systemPrompt}"</p>
                        </Card>
                    );
                })}
            </div>
        )}

        {/* --- FORGE VIEW (Agent Creator) --- */}
        {activeTab === 'FORGE' && (
            <div className="p-4 space-y-4 animate-in slide-in-from-bottom-4 duration-300">
                <div className="flex items-center gap-2 text-purple-400 font-mono text-[10px] uppercase">
                    <Sparkles size={12} /> Design Neural Node
                </div>
                
                <div className="space-y-3">
                    <div>
                        <label className="text-[10px] text-zinc-500 uppercase block mb-1">Archetype Name</label>
                        <input 
                            className="w-full bg-black border border-zinc-800 rounded p-2 text-sm text-zinc-200 focus:border-emerald-500 outline-none"
                            placeholder="e.g. The Quantum Historian"
                            value={newAgent.role}
                            onChange={e => setNewAgent({...newAgent, role: e.target.value})}
                        />
                    </div>

                    <div>
                        <label className="text-[10px] text-zinc-500 uppercase block mb-1">Cognitive Section</label>
                        <select 
                            className="w-full bg-black border border-zinc-800 rounded p-2 text-xs text-zinc-300 outline-none"
                            value={newAgent.section}
                            onChange={e => setNewAgent({...newAgent, section: e.target.value as AgentSection})}
                        >
                            <option value={AgentSection.STRINGS}>STRINGS (Logic/Fact)</option>
                            <option value={AgentSection.WINDS}>WINDS (Chaos/Creative)</option>
                            <option value={AgentSection.BRASS}>BRASS (Adversarial)</option>
                            <option value={AgentSection.PERCUSSION}>PERCUSSION (Execution)</option>
                        </select>
                    </div>

                    <div>
                        <label className="text-[10px] text-zinc-500 uppercase block mb-1">System Core (System Prompt)</label>
                        <textarea 
                            className="w-full h-32 bg-black border border-zinc-800 rounded p-2 text-xs text-zinc-400 resize-none outline-none focus:border-purple-500"
                            placeholder="Define the behavior, biases, and expertise of this node..."
                            value={newAgent.systemPrompt}
                            onChange={e => setNewAgent({...newAgent, systemPrompt: e.target.value})}
                        />
                    </div>

                    <Button 
                        onClick={handleCreateAgent}
                        className="w-full bg-purple-900/20 hover:bg-purple-800/40 text-purple-400 border border-purple-500/30 gap-2"
                    >
                        <Save size={14} /> Commit to InterDrive
                    </Button>
                </div>
            </div>
        )}
      </div>

      <div className="p-4 border-t border-zinc-800 bg-zinc-900/30 text-center">
        <p className="text-[9px] text-zinc-600 font-mono uppercase tracking-widest">Aethelred Cognitive Persistence v2.0</p>
      </div>
    </div>
  );
};
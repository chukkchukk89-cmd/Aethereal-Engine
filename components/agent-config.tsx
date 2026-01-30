import React, { useState, useEffect } from 'react';
import { AgentConfig, AgentSection } from '../types';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { Edit2, Save, RefreshCw, Cpu, RotateCcw, Download, Upload } from 'lucide-react';

interface ModelEntry {
  id: string;
  name: string;
  provider: string;
  explanation: string;
  strengths: string;
  weaknesses: string;
}

interface ModelCatalogue {
  huggingface: ModelEntry[];
  google: ModelEntry[];
}

interface AgentConfigPanelProps {
  agents: AgentConfig[];
  onUpdateAgents: (agents: AgentConfig[]) => void;
}

const SECTION_ORDER = [AgentSection.STRINGS, AgentSection.WINDS, AgentSection.BRASS, AgentSection.PERCUSSION];

export const AgentConfigPanel: React.FC<AgentConfigPanelProps> = ({ agents, onUpdateAgents }) => {
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [modelCatalogue, setModelCatalogue] = useState<ModelCatalogue | null>(null);
  
  // Edit Modal State
  const [editModel, setEditModel] = useState<string>('');
  const [editPrompt, setEditPrompt] = useState<string>('');
  const [isRerolling, setIsRerolling] = useState(false);

  useEffect(() => {
    const fetchCatalogue = async () => {
      try {
        const response = await fetch('http://localhost:8000/api/models/catalogue');
        if (!response.ok) {
          throw new Error('Failed to fetch model catalogue');
        }
        const data: ModelCatalogue = await response.json();
        setModelCatalogue(data);
      } catch (error) {
        console.error("Failed to fetch model catalogue:", error);
      }
    };
    fetchCatalogue();
  }, []);

  // Initialize edit state when modal opens
  useEffect(() => {
    if (editingAgentId) {
      const agent = agents.find(a => a.id === editingAgentId);
      if (agent) {
        setEditModel(agent.model);
        setEditPrompt(agent.systemPrompt);
      }
    }
  }, [editingAgentId, agents]);

  const handleSaveEdit = () => {
    if (!editingAgentId) return;
    const updatedAgents = agents.map(a => 
      a.id === editingAgentId 
        ? { ...a, model: editModel, systemPrompt: editPrompt }
        : a
    );
    onUpdateAgents(updatedAgents);
    setEditingAgentId(null);
  };

  const handleReroll = async () => {
    if (!editingAgentId) return;
    const agent = agents.find(a => a.id === editingAgentId);
    if (!agent) return;

    setIsRerolling(true);
    try {
      const response = await fetch('http://localhost:8000/api/agents/reroll_prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: agent.role,
          current_prompt: editPrompt
        })
      });
      const data = await response.json();
      if (data.new_prompt) {
        setEditPrompt(data.new_prompt);
      }
    } catch (e) {
      console.error("Reroll failed", e);
    } finally {
      setIsRerolling(false);
    }
  };
  
  const getSectionColor = (section: AgentSection) => {
    switch (section) {
      case AgentSection.STRINGS: return "text-blue-400 border-blue-500/30";
      case AgentSection.WINDS: return "text-purple-400 border-purple-500/30";
      case AgentSection.BRASS: return "text-amber-400 border-amber-500/30";
      case AgentSection.PERCUSSION: return "text-emerald-400 border-emerald-500/30";
      default: return "text-zinc-400 border-zinc-700";
    }
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950/50">
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {SECTION_ORDER.map(section => {
          const sectionAgents = agents.filter(a => a.section === section && a.isActive);
          if (sectionAgents.length === 0) return null;

          return (
            <div key={section} className="space-y-3">
              <div className={`text-[10px] font-mono uppercase tracking-widest border-b pb-1 ${getSectionColor(section).split(' ')[0]} border-zinc-800`}>
                {section} Section
              </div>
              <div className="grid gap-3">
                {sectionAgents.map(agent => (
                  <Card key={agent.id} className={`p-3 bg-zinc-900/40 hover:bg-zinc-900/80 transition-colors border ${getSectionColor(section).split(' ')[1]}`}>
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        <Cpu size={14} className="opacity-70" />
                        <span className="text-xs font-bold text-zinc-200">{agent.role.split('(')[0]}</span>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-6 w-6 p-0 hover:bg-white/10"
                        onClick={() => setEditingAgentId(agent.id)}
                      >
                        <Edit2 size={12} />
                      </Button>
                    </div>
                    
                    <div className="flex items-center gap-2 mb-2">
                       <Badge variant="secondary" className="text-[10px] h-4 px-1 rounded-sm font-mono text-zinc-400 bg-black/40">
                         {agent.model}
                       </Badge>
                    </div>

                    <p className="text-[10px] text-zinc-500 line-clamp-2 font-mono leading-relaxed">
                      {agent.systemPrompt}
                    </p>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {editingAgentId && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-zinc-800 flex justify-between items-center">
              <h3 className="font-mono text-sm font-bold text-zinc-200 uppercase">
                Edit Agent: {agents.find(a => a.id === editingAgentId)?.role}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => setEditingAgentId(null)} className="h-6 w-6 p-0">X</Button>
            </div>

            <div className="p-4 space-y-4 flex-1 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-500 uppercase font-mono">Assigned Model</label>
                <select 
                  className="w-full bg-black border border-zinc-700 rounded p-2 text-sm text-zinc-300 focus:border-emerald-500 outline-none"
                  value={editModel}
                  onChange={(e) => setEditModel(e.target.value)}
                >
                  {modelCatalogue ? (
                    <>
                      <optgroup label="Hugging Face">
                        {modelCatalogue.huggingface.map(m => (
                          <option key={m.id} value={m.id} title={`${m.explanation}\n\nStrengths: ${m.strengths}\nWeaknesses: ${m.weaknesses}`}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Google (Future)">
                        {modelCatalogue.google.map(m => (
                          <option key={m.id} value={m.id} title={`${m.explanation}\n\nStrengths: ${m.strengths}\nWeaknesses: ${m.weaknesses}`}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    </>
                  ) : (
                    <option disabled>Loading models...</option>
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                   <label className="text-xs text-zinc-500 uppercase font-mono">System Prompt</label>
                   <Button 
                    variant="outline" size="sm" onClick={handleReroll}
                    disabled={isRerolling}
                    className="h-6 text-[10px] border-zinc-700 hover:bg-zinc-800 text-zinc-300 gap-1"
                   >
                     <RefreshCw size={10} className={isRerolling ? "animate-spin" : ""} />
                     Reroll Persona
                   </Button>
                </div>
                <textarea 
                  className="w-full h-40 bg-black border border-zinc-700 rounded p-3 text-xs font-mono text-zinc-300 focus:border-emerald-500 outline-none leading-relaxed resize-none"
                  value={editPrompt}
                  onChange={(e) => setEditPrompt(e.target.value)}
                  placeholder="Enter system instructions..."
                />
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 flex justify-end gap-2 bg-zinc-900/50">
              <Button variant="ghost" onClick={() => setEditingAgentId(null)} className="text-zinc-400 hover:text-white">Cancel</Button>
              <Button onClick={handleSaveEdit} className="bg-emerald-600 hover:bg-emerald-500 text-white gap-2">
                <Save size={14} /> Save Changes
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
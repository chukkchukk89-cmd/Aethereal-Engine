
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Library, Box, PlusCircle, Save, Cpu, Sparkles, RefreshCw } from 'lucide-react';
import { AgentConfig, AgentSection } from '../types';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Badge } from './ui/badge';
import { v4 as uuidv4 } from 'uuid';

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

interface AgentManagementDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeAgents: AgentConfig[];
  onToggleAgent: (agent: AgentConfig) => void;
  onUpdateAgents: (agents: AgentConfig[]) => void;
  onCastAgents: () => void;
  intent: string;
}

type AgentManagementTab = 'LIBRARY' | 'ARCHIVE' | 'FORGE';

const SECTION_ORDER = [AgentSection.STRINGS, AgentSection.WINDS, AgentSection.BRASS, AgentSection.PERCUSSION];

const AgentManagementDrawer: React.FC<AgentManagementDrawerProps> = ({
  isOpen,
  onClose,
  activeAgents,
  onToggleAgent,
  onUpdateAgents,
  onCastAgents,
  intent,
}) => {
  const [activeTab, setActiveTab] = useState<AgentManagementTab>('LIBRARY');
  const [libraryAgents, setLibraryAgents] = useState<AgentConfig[]>([]);
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [modelCatalogue, setModelCatalogue] = useState<ModelCatalogue | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRerolling, setIsRerolling] = useState(false);

  // Forge/Edit State
  const [currentAgentEdit, setCurrentAgentEdit] = useState<Partial<AgentConfig>>({
    role: '',
    systemPrompt: '',
    section: AgentSection.STRINGS,
    model: 'mistralai/Mistral-7B-Instruct-v0.3'
  });

  // Fetch model catalogue on component mount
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

  // Fetch library agents when drawer opens
  useEffect(() => {
    if (isOpen) {
      const fetchLibrary = async () => {
        try {
          setLoading(true);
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
          setLibraryAgents(mapped);
        } catch (e) {
          console.error("Failed to load InterDrive library", e);
        } finally {
          setLoading(false);
        }
      };
      fetchLibrary();
    }
  }, [isOpen, activeAgents]);

  // Handle opening edit mode for an agent
  useEffect(() => {
    if (editingAgentId) {
      const agentToEdit = activeAgents.find(a => a.id === editingAgentId) || libraryAgents.find(a => a.id === editingAgentId);
      if (agentToEdit) {
        setCurrentAgentEdit(agentToEdit);
      }
    } else {
      // Reset when closing edit mode or switching to forge
      setCurrentAgentEdit({
        role: '',
        systemPrompt: '',
        section: AgentSection.STRINGS,
        model: 'mistralai/Mistral-7B-Instruct-v0.3'
      });
    }
  }, [editingAgentId, activeAgents, libraryAgents]);

  const getSectionColor = (section: AgentSection) => {
    switch (section) {
      case AgentSection.STRINGS: return "text-blue-400 border-blue-500/30";
      case AgentSection.WINDS: return "text-purple-400 border-purple-500/30";
      case AgentSection.BRASS: return "text-amber-400 border-amber-500/30";
      case AgentSection.PERCUSSION: return "text-emerald-400 border-emerald-500/30";
      default: return "text-zinc-400 border-zinc-700";
    }
  };

  const handleSaveAgent = async () => {
    if (!currentAgentEdit.role || !currentAgentEdit.systemPrompt) return;

    if (editingAgentId) {
      // Update existing agent
      const updatedAgents = activeAgents.map(a => 
        a.id === editingAgentId 
          ? { ...a, model: currentAgentEdit.model!, systemPrompt: currentAgentEdit.systemPrompt! }
          : a
      );
      onUpdateAgents(updatedAgents);

      // Also update in library if it exists there (simulating backend persistence)
      setLibraryAgents(prev => prev.map(a => 
        a.id === editingAgentId
          ? { ...a, model: currentAgentEdit.model!, systemPrompt: currentAgentEdit.systemPrompt! }
          : a
      ));

      // Assuming backend call for updating agent
      try {
        await fetch(`/api/interdrive/${editingAgentId}`, { // Example endpoint for update
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(currentAgentEdit)
        });
      } catch (e) {
        console.error("Failed to update agent in InterDrive", e);
      }

      setEditingAgentId(null);
    } else {
      // Create new agent
      const agentToSave = {
        ...currentAgentEdit,
        id: uuidv4(), // Generate a new ID for new agents
        isActive: false
      } as AgentConfig;

      try {
        await fetch('/api/interdrive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(agentToSave)
        });
        setLibraryAgents(prev => [...prev, agentToSave]);
        setCurrentAgentEdit({ role: '', systemPrompt: '', section: AgentSection.STRINGS, model: 'mistralai/Mistral-7-Instruct-v0.3' });
        setActiveTab('ARCHIVE'); // Switch to archive after creation
      } catch (e) {
        console.error("Failed to create agent in InterDrive", e);
      }
    }
  };

  const handleReroll = async () => {
    if (!currentAgentEdit.role) return;

    setIsRerolling(true);
    try {
      const response = await fetch('http://localhost:8000/api/agents/reroll_prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: currentAgentEdit.role,
          current_prompt: currentAgentEdit.systemPrompt || ''
        })
      });
      const data = await response.json();
      if (data.new_prompt) {
        setCurrentAgentEdit(prev => ({ ...prev, systemPrompt: data.new_prompt }));
      }
    } catch (e) {
      console.error("Reroll failed", e);
    } finally {
      setIsRerolling(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black z-40"
            onClick={onClose}
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="fixed top-0 right-0 h-full w-96 bg-zinc-950 text-white shadow-lg z-50 flex flex-col"
          >
            {/* Header */}
            <div className="p-4 border-b border-zinc-800 bg-zinc-900/50">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-emerald-400 font-mono text-sm uppercase tracking-widest">
                  <Database size={16} /> Agent Nexus
                </div>
                <button onClick={onClose} className="text-zinc-500 hover:text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="flex gap-2 mb-4">
                  <Button 
                    onClick={onCastAgents}
                    disabled={!intent}
                    className="w-full bg-purple-900/20 hover:bg-purple-800/40 text-purple-400 border border-purple-500/30 gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    title={!intent ? "Define an intent first in the Console" : "Cast agents based on intent"}
                  >
                      <Sparkles size={14} /> AI-Cast Roster
                  </Button>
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
                    onClick={() => {
                      setActiveTab(tab.id as AgentManagementTab);
                      setEditingAgentId(null); // Exit edit mode when changing tabs
                    }}
                    className={`flex-1 flex flex-col items-center py-1.5 rounded transition-all ${activeTab === tab.id ? 'bg-zinc-800 text-emerald-400 shadow-inner' : 'text-zinc-500 hover:text-zinc-300'}`}
                  >
                    <tab.icon size={14} />
                    <span className="text-[9px] uppercase font-bold mt-1">{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto relative">
              {editingAgentId || activeTab === 'FORGE' ? (
                // --- FORGE / EDIT VIEW ---
                <div className="p-4 space-y-4 animate-in slide-in-from-bottom-4 duration-300">
                  <div className="flex items-center gap-2 text-purple-400 font-mono text-[10px] uppercase">
                    <Sparkles size={12} /> {editingAgentId ? 'Refine Neural Node' : 'Design Neural Node'}
                  </div>
                  
                  <div className="space-y-3">
                      <div>
                          <label className="text-[10px] text-zinc-500 uppercase block mb-1">Archetype Name</label>
                          <input 
                              className="w-full bg-black border border-zinc-800 rounded p-2 text-sm text-zinc-200 focus:border-emerald-500 outline-none"
                              placeholder="e.g. The Quantum Historian"
                              value={currentAgentEdit.role}
                              onChange={e => setCurrentAgentEdit({...currentAgentEdit, role: e.target.value})}
                          />
                      </div>

                      <div>
                          <label className="text-[10px] text-zinc-500 uppercase block mb-1">Cognitive Section</label>
                          <select 
                              className="w-full bg-black border border-zinc-800 rounded p-2 text-xs text-zinc-300 outline-none"
                              value={currentAgentEdit.section}
                              onChange={e => setCurrentAgentEdit({...currentAgentEdit, section: e.target.value as AgentSection})}
                          >
                              {SECTION_ORDER.map(section => (
                                <option key={section} value={section}>{section} ({section === AgentSection.STRINGS ? 'Logic/Fact' : section === AgentSection.WINDS ? 'Chaos/Creative' : section === AgentSection.BRASS ? 'Adversarial' : 'Execution'})</option>
                              ))}
                          </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-500 uppercase font-mono">Assigned Model</label>
                        <select 
                          className="w-full bg-black border border-zinc-700 rounded p-2 text-sm text-zinc-300 focus:border-emerald-500 outline-none"
                          value={currentAgentEdit.model}
                          onChange={(e) => setCurrentAgentEdit({...currentAgentEdit, model: e.target.value})}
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
                          <label className="text-[10px] text-zinc-500 uppercase block mb-1">System Core (System Prompt)</label>
                          <Button 
                            variant="outline" size="sm" onClick={handleReroll}
                            disabled={isRerolling || !currentAgentEdit.role}
                            className="h-6 text-[10px] border-zinc-700 hover:bg-zinc-800 text-zinc-300 gap-1"
                          >
                            <RefreshCw size={10} className={isRerolling ? "animate-spin" : ""} />
                            Reroll Persona
                          </Button>
                        </div>
                        <textarea 
                            className="w-full h-32 bg-black border border-zinc-800 rounded p-2 text-xs text-zinc-400 resize-none outline-none focus:border-purple-500"
                            placeholder="Define the behavior, biases, and expertise of this node..."
                            value={currentAgentEdit.systemPrompt}
                            onChange={e => setCurrentAgentEdit({...currentAgentEdit, systemPrompt: e.target.value})}
                        />
                      </div>

                      <Button 
                          onClick={handleSaveAgent}
                          className="w-full bg-purple-900/20 hover:bg-purple-800/40 text-purple-400 border border-purple-500/30 gap-2"
                      >
                          <Save size={14} /> {editingAgentId ? 'Update Node' : 'Commit to InterDrive'}
                      </Button>
                  </div>
                </div>
              ) : (
                // --- LIBRARY / ARCHIVE VIEWS ---
                <div className="p-4 space-y-3">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter mb-2">
                    {activeTab === 'LIBRARY' ? 'Current Symphony Roster' : 'Cognitive Artifacts'}
                  </p>
                  {loading ? (
                    <div className="text-center py-10 text-zinc-700 text-xs italic">Loading agents...</div>
                  ) : (
                    (activeTab === 'LIBRARY' ? activeAgents : libraryAgents).length === 0 ? (
                      <div className="text-center py-10 text-zinc-700 text-xs italic">No agents found.</div>
                    ) : (
                      (activeTab === 'LIBRARY' ? activeAgents : libraryAgents).map(agent => {
                        const isActive = activeAgents.some(a => a.id === agent.id);
                        return (
                          <Card 
                            key={agent.id}
                            className={`p-3 bg-zinc-900/40 hover:bg-zinc-900/80 transition-colors border 
                              ${activeTab === 'LIBRARY' ? getSectionColor(agent.section).split(' ')[1] + '/20 bg-emerald-950/20' : getSectionColor(agent.section).split(' ')[1] + ' opacity-70'}
                              ${isActive && activeTab === 'ARCHIVE' ? 'opacity-40 grayscale' : ''}
                            `}
                            onClick={() => {
                                if (activeTab === 'ARCHIVE' && isActive) return; // Cannot activate an already active agent from archive
                                onToggleAgent(agent);
                            }}
                          >
                            <div className="flex justify-between items-start mb-2">
                              <div className="flex items-center gap-2">
                                <Cpu size={14} className="opacity-70" />
                                <span className="text-xs font-bold text-zinc-200">{agent.role}</span>
                              </div>
                              {activeTab === 'ARCHIVE' && (
                                <Button 
                                  variant="ghost" 
                                  size="sm" 
                                  className="h-6 w-6 p-0 hover:bg-white/10"
                                  onClick={(e) => {
                                    e.stopPropagation(); // Prevent card onClick from firing
                                    setEditingAgentId(agent.id);
                                    setActiveTab('FORGE'); // Switch to forge tab for editing
                                  }}
                                >
                                  <Sparkles size={12} className="text-purple-400" />
                                </Button>
                              )}
                              {activeTab === 'LIBRARY' && isActive && (
                                <Badge variant="secondary" className="bg-emerald-900/50 text-emerald-300 border-emerald-500/30">Active</Badge>
                              )}
                            </div>
                            
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="secondary" className="text-[10px] h-4 px-1 rounded-sm font-mono text-zinc-400 bg-black/40">
                                {agent.model}
                              </Badge>
                              <Badge variant="secondary" className="text-[10px] h-4 px-1 rounded-sm font-mono text-zinc-400 bg-black/40 uppercase">
                                {agent.section}
                              </Badge>
                            </div>

                            <p className="text-[10px] text-zinc-500 line-clamp-2 font-mono leading-relaxed">
                              {agent.systemPrompt}
                            </p>
                          </Card>
                        );
                      })
                    )
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-zinc-800 bg-zinc-900/30 text-center shrink-0">
              <p className="text-[9px] text-zinc-600 font-mono uppercase tracking-widest">Aethelred Cognitive Persistence v2.0</p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
export default AgentManagementDrawer;

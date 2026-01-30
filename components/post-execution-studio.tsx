import React, { useState } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Edit3, Zap, RefreshCw, Send, ShieldAlert, Check, Copy } from 'lucide-react';

interface PostExecutionStudioProps {
  initialArtifact: string;
  onChallenge: (artifact: string) => void;
  onRefine: (artifact: string, instruction: string) => Promise<string>;
  onReset: () => void;
}

export const PostExecutionStudio: React.FC<PostExecutionStudioProps> = ({ 
  initialArtifact, 
  onChallenge, 
  onRefine,
  onReset
}) => {
  const [artifact, setArtifact] = useState(initialArtifact);
  const [refineInstruction, setRefineInstruction] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRefine = async () => {
    if (!refineInstruction.trim()) return;
    setIsRefining(true);
    try {
      const refined = await onRefine(artifact, refineInstruction);
      setArtifact(refined);
      setRefineInstruction("");
    } catch (e) {
      console.error(e);
      alert("Refinement failed.");
    } finally {
      setIsRefining(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(artifact);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 backdrop-blur-sm relative">
      <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/10 to-black pointer-events-none" />
      
      {/* Header */}
      <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/40 relative z-10">
        <div className="flex items-center gap-2 text-emerald-400 font-mono text-sm uppercase tracking-widest">
           <Zap size={16} /> Analysis Studio
        </div>
        <Button variant="ghost" size="sm" onClick={onReset} className="text-zinc-500 hover:text-zinc-300">
           New Session
        </Button>
      </div>

      <div className="flex-1 flex flex-col md:flex-row p-6 gap-6 overflow-hidden relative z-10">
        
        {/* Main Artifact Editor */}
        <div className="flex-1 flex flex-col gap-2 min-h-0">
           <div className="flex justify-between items-center text-xs font-mono text-zinc-500 uppercase">
              <span>Final Artifact</span>
              <div className="flex gap-2 items-center">
                  <button onClick={handleCopy} className="text-zinc-500 hover:text-emerald-400 transition-colors">
                      {copied ? <Check size={14} className="text-emerald-500"/> : <Copy size={14}/>}
                  </button>
                  <span className="text-zinc-700">Editable</span>
              </div>
           </div>
           <textarea 
             className="flex-1 bg-black/40 border border-zinc-800 rounded-lg p-6 text-sm md:text-base font-mono leading-relaxed text-zinc-300 focus:outline-none focus:border-emerald-500/50 resize-none shadow-inner"
             value={artifact}
             onChange={(e) => setArtifact(e.target.value)}
           />
        </div>

        {/* Action Panel */}
        <div className="w-full md:w-80 flex flex-col gap-6 shrink-0">
           
           {/* Refine Box */}
           <Card className="p-4 bg-zinc-900/40 border-zinc-800 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-300 uppercase">
                 <Edit3 size={14} /> Refine Artifact
              </div>
              <p className="text-[10px] text-zinc-500">
                Send instructions to the Percussion Guild to polish, format, or condense the text.
              </p>
              <textarea 
                className="w-full h-24 bg-black border border-zinc-700 rounded p-3 text-xs text-zinc-300 focus:border-purple-500 outline-none resize-none"
                placeholder="e.g., 'Make it more concise', 'Convert to bullet points', 'Add legal disclaimers'..."
                value={refineInstruction}
                onChange={(e) => setRefineInstruction(e.target.value)}
              />
              <Button 
                onClick={handleRefine} 
                disabled={isRefining || !refineInstruction}
                className="w-full bg-purple-900/50 hover:bg-purple-800 text-purple-200 border border-purple-500/30"
              >
                {isRefining ? <RefreshCw className="animate-spin mr-2" size={14} /> : <Send size={14} className="mr-2" />}
                Run Refinement
              </Button>
           </Card>

           {/* Challenge Box */}
           <Card className="p-4 bg-amber-950/10 border-amber-900/30 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-500 uppercase">
                 <ShieldAlert size={14} /> Challenge This
              </div>
              <p className="text-[10px] text-zinc-500">
                Feed this artifact back into the engine as a hypothesis. 
                Automatically maximizes <strong>Adversarial Brass</strong> settings for a ruthless stress test.
              </p>
              <Button 
                onClick={() => onChallenge(artifact)}
                className="w-full bg-amber-900/20 hover:bg-amber-900/40 text-amber-200 border border-amber-500/30"
              >
                Start Adversarial Cycle
              </Button>
           </Card>

        </div>
      </div>
    </div>
  );
};

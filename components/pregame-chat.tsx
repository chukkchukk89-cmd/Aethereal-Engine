import React, { useState, useEffect, useRef } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { SymphonyScore } from '../types';
import { ChevronRight, Cpu, Loader2 } from 'lucide-react';
import { conductSymphony } from '../features/conductor/service';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface PregameChatProps {
  onFinalize: (score: SymphonyScore) => void;
}

export const PregameChat: React.FC<PregameChatProps> = ({ onFinalize }) => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: "I am the Conductor. Describe your intent, and I will score the symphony." }
  ]);
  const [userInput, setUserInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scorePreview, setScorePreview] = useState<SymphonyScore | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const sendMessage = async () => {
    if (!userInput.trim()) return;

    const currentInput = userInput.trim();
    const newMessages: Message[] = [...messages, { role: 'user', content: currentInput }];
    setMessages(newMessages);
    setUserInput("");
    setIsTyping(true);

    try {
      // Use the dedicated Scoping Endpoint
      const response = await fetch('/api/chat/scoping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
              history: newMessages
          })
      });

      if (!response.ok) throw new Error("Backend connection failed");

      const data = await response.json();
      setMessages(prev => [...prev, { role: 'assistant', content: data.response }]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'assistant', content: "Communication error. The Conductor is currently indisposed. Please check your Hugging Face token." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const generateScore = async () => {
    setIsAnalyzing(true);
    setScorePreview(null);
    try {
      const fullConversation = messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join('\n');
      const score = await conductSymphony(fullConversation);
      setScorePreview(score);
    } catch (error: any) {
      console.error("Analysis error:", error);
      const errorMessage = error.response ? (await error.response.json()).detail : error.message;
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: `I encountered an error during my analysis: ${errorMessage}. Please check the system logs for more details.` 
      }]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950/30">
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
             <div className={`max-w-[85%] p-3 rounded-lg text-sm leading-relaxed ${
               msg.role === 'user' 
                 ? 'bg-zinc-100 text-zinc-900 rounded-tr-none' 
                 : 'bg-zinc-800/80 text-zinc-200 border border-zinc-700/50 rounded-tl-none'
             }`}>
               {msg.content}
             </div>
          </div>
        ))}
        {isTyping && (
           <div className="flex justify-start">
             <div className="bg-zinc-800/80 p-3 rounded-lg rounded-tl-none flex items-center gap-1.5 h-10">
               <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce" />
               <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce delay-100" />
               <div className="w-1.5 h-1.5 bg-zinc-500 rounded-full animate-bounce delay-200" />
             </div>
           </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-zinc-800/50 bg-zinc-900/20">
        {scorePreview ? (
           <div className="mb-4 animate-in slide-in-from-bottom-5">
             <Card className="p-4 bg-emerald-950/20 border-emerald-500/30">
               <div className="flex justify-between items-start mb-2">
                 <div className="text-xs font-mono text-emerald-400 uppercase tracking-widest">Score Generated</div>
                 <Button size="sm" onClick={() => onFinalize(scorePreview)} className="h-6 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] uppercase">
                   <Cpu size={12} className="mr-1"/> Configure Agents
                 </Button>
               </div>
               <div className="text-zinc-300 font-bold text-sm mb-1">{scorePreview.title}</div>
               <div className="text-zinc-500 text-xs italic">{scorePreview.intent}</div>
               <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] font-mono text-zinc-400">
                  <div>Entropy: {scorePreview.entropy}</div>
                  <div>Mode: {scorePreview.recommended_mode || "AUTO"}</div>
               </div>
             </Card>
           </div>
        ) : messages.length > 2 && !isAnalyzing && !isTyping && (
           <div className="mb-2 flex justify-center">
             <Button 
               variant="ghost" 
               size="sm" 
               onClick={generateScore} 
               className="text-xs text-zinc-500 hover:text-emerald-400 font-mono flex items-center gap-2"
             >
               <Cpu size={12} /> Generate Score from Context
             </Button>
           </div>
        )}

        {isAnalyzing && (
            <div className="mb-2 flex justify-center text-xs font-mono text-zinc-500 animate-pulse">
               Calculating Entropy...
            </div>
        )}

        <div className="relative">
          <input
            className="w-full bg-zinc-950 border border-zinc-800 rounded-lg py-3 px-4 text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/30 transition-colors pr-10"
            placeholder="Type your directive..."
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            disabled={isTyping || isAnalyzing}
          />
          <button 
            onClick={sendMessage}
            disabled={!userInput.trim() || isTyping || isAnalyzing}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-500 hover:text-emerald-400 disabled:opacity-30 transition-colors"
          >
            {isTyping ? <Loader2 size={16} className="animate-spin"/> : <ChevronRight size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
};
import React, { useState, useEffect } from 'react';
import { ChevronRight, Cpu } from 'lucide-react';
import { Chat } from '@google/genai';

interface PregameViewProps {
  chatHistory: { role: 'user' | 'model'; text: string }[];
  onSendMessage: (text: string) => void;
  onFinalize: () => void;
  isTyping: boolean;
}

export const PregameView: React.FC<PregameViewProps> = ({ 
  chatHistory, 
  onSendMessage, 
  onFinalize, 
  isTyping 
}) => {
  const [userInput, setUserInput] = useState('');
  const bottomRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isTyping]);

  const handleSend = () => {
    if (!userInput.trim()) return;
    onSendMessage(userInput);
    setUserInput('');
  };

  return (
    <div className="flex-1 flex flex-col max-w-3xl mx-auto w-full p-4 h-full">
      <div className="flex-1 overflow-y-auto space-y-6 mb-4 pr-2">
        {chatHistory.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] p-4 rounded-2xl ${msg.role === 'user' ? 'bg-white text-black rounded-tr-none' : 'bg-zinc-800 border border-white/10 rounded-tl-none'}`}>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</p>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-zinc-800 border border-white/10 p-4 rounded-2xl rounded-tl-none flex gap-1">
              <span className="w-2 h-2 bg-white/40 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-white/40 rounded-full animate-bounce delay-75"></span>
              <span className="w-2 h-2 bg-white/40 rounded-full animate-bounce delay-150"></span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      
      <div className="flex flex-col gap-2">
        <div className="relative">
          <input 
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Describe your wicked problem..."
            className="w-full bg-zinc-900/80 border border-white/10 p-4 rounded-xl focus:outline-none focus:border-white/30 pr-12 text-sm md:text-base"
            disabled={isTyping}
          />
          <button 
            onClick={handleSend}
            disabled={!userInput.trim() || isTyping}
            className="absolute right-2 top-2 p-2 bg-white text-black rounded-lg hover:bg-zinc-200 disabled:opacity-50 transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        {chatHistory.length > 2 && (
          <button 
            onClick={onFinalize}
            className="self-center mt-2 text-xs font-mono text-white/50 hover:text-white flex items-center gap-2 hover:underline"
          >
            <Cpu size={12} />
            GENERATE SYMPHONY SCORE
          </button>
        )}
      </div>
    </div>
  );
};

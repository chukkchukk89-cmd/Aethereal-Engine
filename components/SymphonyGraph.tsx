import React from 'react';
import { motion } from 'framer-motion';
import { AgentConfig, AgentSection } from '../types';

interface SymphonyGraphProps {
  agents: AgentConfig[];
  activeAgentId?: string;
}

export const SymphonyGraph: React.FC<SymphonyGraphProps> = ({ agents, activeAgentId }) => {
  // Simple layout logic based on section
  const getPosition = (index: number, total: number, sectionIndex: number) => {
    const angle = (index / total) * Math.PI * 2;
    const radius = 120;
    const x = Math.cos(angle) * radius + 200; // Center 200,200
    const y = Math.sin(angle) * radius + 200;
    return { x, y };
  };

  // Group agents by section for layout
  const sections = [AgentSection.STRINGS, AgentSection.WINDS, AgentSection.BRASS, AgentSection.PERCUSSION];
  
  const nodes = agents.map((agent, i) => {
    const sectionIdx = sections.indexOf(agent.section);
    // Offset by section to cluster them slightly
    const sectionOffset = (sectionIdx / sections.length) * Math.PI * 2;
    const internalOffset = (i % 3) * 0.5; 
    const radius = sectionIdx === 3 ? 0 : 120; // Percussion in center
    const angle = sectionOffset + internalOffset;
    
    const x = sectionIdx === 3 ? 200 : Math.cos(angle) * radius + 200;
    const y = sectionIdx === 3 ? 200 : Math.sin(angle) * radius + 200;

    return { ...agent, x, y };
  });

  return (
    <div className="w-full h-full flex items-center justify-center relative overflow-hidden">
      <svg width="400" height="400" viewBox="0 0 400 400" className="w-full h-full max-w-[500px] max-h-[500px]">
        {/* Connections (Background) */}
        <g className="opacity-20 stroke-white stroke-1">
           {nodes.map((node, i) => (
             nodes.map((other, j) => (
               i < j && node.section !== other.section ? (
                 <line key={`${i}-${j}`} x1={node.x} y1={node.y} x2={other.x} y2={other.y} />
               ) : null
             ))
           ))}
        </g>

        {/* Nodes */}
        {nodes.map((node) => {
          const isActive = activeAgentId === node.id;
          const color = 
            node.section === AgentSection.STRINGS ? '#60a5fa' :
            node.section === AgentSection.WINDS ? '#c084fc' :
            node.section === AgentSection.BRASS ? '#fbbf24' : '#34d399';

          return (
            <motion.g 
              key={node.id}
              initial={false}
              animate={{ scale: isActive ? 1.2 : 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            >
              <circle 
                cx={node.x} 
                cy={node.y} 
                r={isActive ? 12 : 8} 
                fill={color} 
                className={`transition-all duration-300 ${isActive ? 'brightness-125 shadow-[0_0_20px_rgba(255,255,255,0.5)]' : 'opacity-60'}`}
              />
              {isActive && (
                 <circle cx={node.x} cy={node.y} r={20} stroke={color} fill="none" className="animate-ping opacity-75" />
              )}
              <text 
                x={node.x} 
                y={node.y + 24} 
                textAnchor="middle" 
                fill={color} 
                fontSize="10" 
                className="font-mono uppercase tracking-widest pointer-events-none"
              >
                {isActive ? node.role.split(' ')[0] : ''}
              </text>
            </motion.g>
          );
        })}
      </svg>
      
      {/* Decorative center visualizer */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 border border-white/5 rounded-full pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 border border-white/5 rounded-full pointer-events-none" />
    </div>
  );
};

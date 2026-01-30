
import React, { useEffect, useState, useCallback } from 'react';
import ReactFlow, { 
  Background, 
  Controls, 
  Node, 
  Edge, 
  useNodesState, 
  useEdgesState
} from 'reactflow';

const initialNodes: Node[] = [
  { id: 'CONDUCTOR', position: { x: 250, y: 0 }, data: { label: 'CONDUCTOR' }, type: 'input', style: { background: '#18181b', color: '#fff', border: '1px solid #52525b', width: 120 } },
  { id: 'SWARM', position: { x: 50, y: 150 }, data: { label: 'SWARM (Logic)' }, style: { background: '#18181b', color: '#fff', border: '1px solid #52525b', width: 150 } },
  { id: 'COLLIDER', position: { x: 450, y: 150 }, data: { label: 'COLLIDER (Creative)' }, style: { background: '#18181b', color: '#fff', border: '1px solid #52525b', width: 150 } },
  { id: 'BRASS', position: { x: 250, y: 300 }, data: { label: 'BRASS (Adversary)' }, style: { background: '#18181b', color: '#fff', border: '1px solid #52525b', width: 150 } },
  { id: 'PERCUSSION', position: { x: 250, y: 450 }, data: { label: 'PERCUSSION' }, type: 'output', style: { background: '#18181b', color: '#fff', border: '1px solid #52525b', width: 120 } }
];

const initialEdges: Edge[] = [
  { id: 'e1-2', source: 'CONDUCTOR', target: 'SWARM', animated: true },
  { id: 'e1-3', source: 'CONDUCTOR', target: 'COLLIDER', animated: true },
  { id: 'e2-3', source: 'SWARM', target: 'COLLIDER' },
  { id: 'e2-4', source: 'SWARM', target: 'BRASS' },
  { id: 'e3-4', source: 'COLLIDER', target: 'BRASS' },
  { id: 'e4-5', source: 'BRASS', target: 'PERCUSSION' }
];

export const AgentGraph: React.FC<{ sessionId: string | null }> = ({ sessionId }) => {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [activeNode, setActiveNode] = useState<string | null>(null);

  const updateNodeStatus = useCallback((nodeId: string, status: string) => {
    // Neural Pulse logic
    if (nodeId === 'BUSY_START') {
        setNodes(nds => nds.map(n => n.id === activeNode ? { ...n, className: 'animate-pulse border-blue-400 shadow-[0_0_15px_rgba(56,189,248,0.5)]' } : n));
        return;
    }
    if (nodeId === 'BUSY_END') {
        setNodes(nds => nds.map(n => ({ ...n, className: '' })));
        return;
    }

    if (status === 'active') setActiveNode(nodeId);

    setNodes((nds) => 
      nds.map((node) => {
        if (node.id === nodeId) {
          let style = { ...node.style };
          if (status === 'active') {
            style = { ...style, background: '#0284c7', borderColor: '#38bdf8' };
          } else if (status === 'success') {
            style = { ...style, background: '#059669', borderColor: '#34d399' };
          } else if (status === 'skipped') {
            style = { ...style, background: '#27272a', opacity: 0.5 };
          }
          return { ...node, style };
        }
        return node;
      })
    );
  }, [setNodes, activeNode]);

  useEffect(() => {
    if (!sessionId) { setNodes(initialNodes); return; }
    const es = new EventSource(`/api/stream/graph?session_id=${sessionId}`);
    es.addEventListener('graph', (e) => {
      try {
        const d = JSON.parse(e.data);
        if (d.node && d.status) updateNodeStatus(d.node, d.status);
      } catch {}
    });
    return () => es.close();
  }, [sessionId, updateNodeStatus, setNodes]);

  return (
    <div className="w-full h-full bg-zinc-950 rounded-lg border border-zinc-800 overflow-hidden relative">
      <style>{`
        .animate-pulse { animation: pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        @keyframes pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .7; transform: scale(1.02); } }
      `}</style>
      <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} fitView nodesDraggable={false}>
        <Background color="#27272a" gap={16} />
      </ReactFlow>
    </div>
  );
};

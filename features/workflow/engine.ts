// A lightweight State Graph Engine for TypeScript
// Mimics the basic behavior of LangGraph for client-side orchestration.

export interface GraphState {
  [key: string]: any;
}

export type NodeFunction<T extends GraphState> = (state: T) => Promise<Partial<T>>;
export type EdgeCondition<T extends GraphState> = (state: T) => string;

export class StateGraph<T extends GraphState> {
  private nodes: Map<string, NodeFunction<T>> = new Map();
  private edges: Map<string, string | EdgeCondition<T>> = new Map();
  private entryPoint: string = '';
  private endPoint: string = '__END__';

  constructor() {}

  public addNode(name: string, fn: NodeFunction<T>) {
    this.nodes.set(name, fn);
  }

  public setEntryPoint(nodeName: string) {
    this.entryPoint = nodeName;
  }

  // Add a direct edge: From Node A -> Node B
  public addEdge(from: string, to: string) {
    this.edges.set(from, to);
  }

  // Add a conditional edge: From Node A -> (Logic) -> Node B or Node C
  public addConditionalEdge(from: string, condition: EdgeCondition<T>) {
    this.edges.set(from, condition);
  }

  public compile() {
    return new CompiledGraph<T>(this.nodes, this.edges, this.entryPoint, this.endPoint);
  }
}

export class CompiledGraph<T extends GraphState> {
  constructor(
    private nodes: Map<string, NodeFunction<T>>,
    private edges: Map<string, string | EdgeCondition<T>>,
    private entryPoint: string,
    private endPoint: string
  ) {}

  public async *stream(initialState: T) {
    let currentNodeName = this.entryPoint;
    let currentState = { ...initialState };

    while (currentNodeName !== this.endPoint) {
      const nodeFn = this.nodes.get(currentNodeName);
      
      if (!nodeFn) {
        throw new Error(`Node '${currentNodeName}' not found in graph.`);
      }

      // Yield current status before execution
      yield { node: currentNodeName, state: currentState, type: 'start' };

      // Execute Node
      const stateUpdate = await nodeFn(currentState);
      currentState = { ...currentState, ...stateUpdate };

      // Yield updated state after execution
      yield { node: currentNodeName, state: currentState, type: 'end' };

      // Determine Next Node
      const edge = this.edges.get(currentNodeName);
      
      if (!edge) {
        // If no edge defined, we stop (or go to END if implicit)
        currentNodeName = this.endPoint;
      } else if (typeof edge === 'string') {
        currentNodeName = edge;
      } else {
        // Conditional Logic
        currentNodeName = edge(currentState);
      }
    }
  }
}

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  // Explicitly declare props to satisfy TS compiler in strict environments
  public props: Props;

  public state: State = {
    hasError: false,
    error: null,
  };

  constructor(props: Props) {
    super(props);
    this.props = props;
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error in React Application:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen bg-[#09090b] flex items-center justify-center p-6">
          <Card className="max-w-md w-full p-6 border-red-900/30 bg-red-950/10">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="h-12 w-12 rounded-full bg-red-900/20 flex items-center justify-center text-red-500">
                <AlertTriangle size={24} />
              </div>
              <h2 className="text-xl font-bold text-zinc-100 font-mono uppercase tracking-widest">
                System Interface Failure
              </h2>
              <p className="text-zinc-400 text-sm">
                The Glass Box Interface has encountered a critical rendering error. 
                The Aethelred Engine may still be running in the background.
              </p>
              
              <div className="w-full bg-black/50 p-3 rounded text-left border border-red-900/30">
                <p className="text-red-400 font-mono text-xs break-all">
                    {this.state.error?.message || "Unknown Error"}
                </p>
              </div>

              <Button 
                onClick={() => window.location.reload()} 
                className="w-full bg-red-900/20 hover:bg-red-900/40 text-red-200 border border-red-500/30"
              >
                <RefreshCcw size={14} className="mr-2" />
                Reinitialize Interface
              </Button>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
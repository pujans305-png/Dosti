import React from 'react';
import { AlertTriangle, RotateCcw, Sparkles } from 'lucide-react';
import { runAutoHeal } from '../lib/autoHealAi';

interface State {
  hasError: boolean;
  message: string;
  healing: boolean;
  healSummary: string;
  autoRecoveredOnce: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      healing: false,
      healSummary: '',
      autoRecoveredOnce: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed.error) {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const rawMsg = error?.message || 'Unexpected UI error';
    this.setState({ healing: true });
    void runAutoHeal(rawMsg, {
      route: 'ErrorBoundary',
      context: (info?.componentStack || '').slice(0, 400),
    })
      .then((res) => {
        if (!this.state.autoRecoveredOnce) {
          this.setState({
            healing: false,
            healSummary: res.fixSummary,
            autoRecoveredOnce: true,
            hasError: false,
            message: '',
          });
        } else {
          this.setState({
            healing: false,
            healSummary: res.fixSummary,
          });
        }
      })
      .catch(() => {
        this.setState({ healing: false });
      });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07060B] text-[#F5F3FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#120F1C] border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-[#A89FC0] leading-relaxed break-words">
              {this.state.message}
            </p>
            {this.state.healSummary && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200 flex items-start gap-2">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                <span>{this.state.healSummary}</span>
              </div>
            )}
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={this.state.healing}
                onClick={() =>
                  this.setState({
                    hasError: false,
                    message: '',
                    healSummary: '',
                  })
                }
                className="flex-1 min-h-[44px] rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white font-semibold text-sm flex items-center justify-center gap-2 transition"
              >
                <Sparkles className="w-4 h-4 text-emerald-300" />
                {this.state.healing ? 'Auto-Fixing...' : 'Try Resume'}
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Reload DOSTI
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/** Graceful recovery boundary preventing blank screens if a 3D or UI component throws */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('[Desert Archaeologist] UI ErrorBoundary caught:', error);
  }

  private handleResetHud = () => {
    try {
      localStorage.removeItem('da_hud_config_v2');
    } catch {
      // ignore storage restrictions
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#14100c] text-[#f5ecd9] p-6">
          <div className="max-w-md w-full rounded-xl border border-[#d8a64f]/55 bg-[#1b140e] p-6 shadow-2xl space-y-4 text-center">
            <h1 className="font-display text-xl font-bold text-[#e6c37a]">
              Display Interrupted
            </h1>
            <p className="text-xs text-[#d9c8aa] leading-relaxed">
              The game encountered a display error and paused safely so your progress is protected.
            </p>
            <p className="text-[11px] font-mono text-[#9e8a6c] break-words bg-black/35 rounded p-2">
              {this.state.message}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-[#d8a64f] hover:bg-[#e5b864] text-[#14100c] font-semibold text-xs cursor-pointer"
              >
                Reload Game
              </button>
              <button
                onClick={this.handleResetHud}
                className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[#f5ecd9] font-semibold text-xs cursor-pointer"
              >
                Reset HUD & Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

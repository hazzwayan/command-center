import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Copy, Check, Home, ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    copied: false,
    showDetails: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught component error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleHardReset = () => {
    try {
      // Clear session/temporary keys without deleting primary offline database
      sessionStorage.clear();
    } catch (e) {
      console.warn('Could not clear sessionStorage:', e);
    }
    window.location.href = window.location.origin;
  };

  private handleResetState = () => {
    if (this.props.onReset) {
      this.props.onReset();
    }
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  private handleCopyError = () => {
    const errorText = [
      `[Command Center Error Report]`,
      `Waktu: ${new Date().toLocaleString('id-ID')}`,
      `Pesan: ${this.state.error?.message || 'Unknown Error'}`,
      `Stack Trace:`,
      this.state.error?.stack || 'No stack trace',
      `Component Stack:`,
      this.state.errorInfo?.componentStack || 'No component stack',
    ].join('\n\n');

    navigator.clipboard.writeText(errorText).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2500);
    });
  };

  public render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || 'Terjadi kesalahan tidak terduga pada antarmuka aplikasi.';

      return (
        <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 select-none font-sans">
          <div className="w-full max-w-xl bg-slate-900/90 backdrop-blur-xl border border-rose-500/30 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-rose-950/20 relative overflow-hidden">
            {/* Ambient Background Glow */}
            <div className="absolute -top-24 -left-24 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header Icon & Title */}
            <div className="flex items-start gap-4 mb-5">
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 shrink-0 shadow-inner">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-semibold">
                    Anti-Crash Guard
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 inline" /> Data Aman
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white mt-1 tracking-tight">
                  {this.props.fallbackTitle || 'Terjadi Kendala pada Tampilan'}
                </h2>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Sistem keamanan mencegah layar menjadi hitam. Seluruh data ibadah, task, jadwal kajian, dan catatan Anda tetap tersimpan aman di cloud & lokal.
                </p>
              </div>
            </div>

            {/* Short Error Box */}
            <div className="mb-6 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 font-mono text-xs text-rose-300 break-words flex items-start gap-2.5">
              <span className="text-rose-500 font-bold shrink-0">✕</span>
              <span className="line-clamp-2 select-text">{errorMessage}</span>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 mb-5">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-all shadow-lg shadow-emerald-950/40 active:scale-[0.98] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Muat Ulang Aplikasi</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetState}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium text-xs transition-all active:scale-[0.98] cursor-pointer"
              >
                <Home className="w-4 h-4 text-emerald-400" />
                <span>Coba Pulihkan Menu</span>
              </button>

              <button
                type="button"
                onClick={this.handleCopyError}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/80 text-xs transition-all active:scale-[0.98] cursor-pointer"
                title="Salin rincian error untuk troubleshooting"
              >
                {this.state.copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400 font-semibold">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Log</span>
                  </>
                )}
              </button>
            </div>

            {/* Collapsible Technical Details */}
            <div className="border-t border-slate-800/80 pt-3">
              <button
                type="button"
                onClick={() => this.setState({ showDetails: !this.state.showDetails })}
                className="flex items-center justify-between w-full text-[11px] text-slate-400 hover:text-slate-200 transition-colors py-1 cursor-pointer"
              >
                <span>Lihat Detail Teknis Masalah</span>
                {this.state.showDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {this.state.showDetails && (
                <div className="mt-2.5 p-3 rounded-lg bg-black/50 border border-slate-800 text-[10px] font-mono text-slate-400 overflow-x-auto max-h-48 overflow-y-auto select-text space-y-2">
                  <div>
                    <div className="text-rose-400 font-bold mb-0.5">Stack Trace:</div>
                    <pre className="whitespace-pre-wrap">{this.state.error?.stack || 'Tidak ada detail stack'}</pre>
                  </div>
                  {this.state.errorInfo?.componentStack && (
                    <div>
                      <div className="text-amber-400 font-bold mb-0.5">Komponen Terdampak:</div>
                      <pre className="whitespace-pre-wrap">{this.state.errorInfo.componentStack}</pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

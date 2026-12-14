import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Home, RefreshCw, ShieldAlert } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error ditangani secara senyap di batas komponen tanpa membocorkan detail teknis
  }

  componentDidUpdate(prevProps: AppErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  handleHome = () => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-[70vh] w-full items-center justify-center bg-[#050507] px-4 py-16 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0D0D12] p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/[0.06] text-white">
            <ShieldAlert className="h-7 w-7 text-rose-400" />
          </div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
            Terjadi gangguan sementara pada tampilan. Silakan muat ulang halaman
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-zinc-400 sm:text-sm">
            Anda dapat memuat ulang halaman ini atau kembali ke beranda untuk melanjutkan menonton.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-black transition hover:bg-zinc-200"
            >
              <RefreshCw className="h-4 w-4" />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={this.handleHome}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
            >
              <Home className="h-4 w-4" />
              Beranda
            </button>
          </div>
        </div>
      </div>
    );
  }
}

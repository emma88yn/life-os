import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface WindowErrorBoundaryProps {
  windowTitle?: string;
  children: React.ReactNode;
}

interface WindowErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WindowErrorBoundary extends React.Component<
  WindowErrorBoundaryProps,
  WindowErrorBoundaryState
> {
  constructor(props: WindowErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): WindowErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'حدث خطأ غير متوقع داخل هذه النافذة',
    };
  }

  componentDidCatch(error: Error) {
    // Kept clean without crashing sibling windows
    if (typeof console !== 'undefined' && console.warn) {
      console.warn(`[WindowErrorBoundary:${this.props.windowTitle || 'Widget'}]`, error);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-black/35 text-slate-100 select-none"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-3">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-extrabold text-white mb-1">
            {this.props.windowTitle
              ? `تعذر عرض نافذة "${this.props.windowTitle}" مؤقتاً`
              : 'تعذر عرض هذا الجزء مؤقتاً'}
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mb-4 leading-relaxed">
            تم عزل الخلل لحماية بقية بياناتك وعملك المفتوح. يمكنك إعادة تحميل النافذة بأمان الآن.
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة تحميل النافذة</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

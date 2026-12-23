import { Component, ErrorInfo, ReactNode } from 'react';
import { Home, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Element Frontline runtime error:', error, info);
  }

  private handleRecover = () => {
    this.setState({ hasError: false });
  };

  private handleResetToHome = () => {
    try {
      sessionStorage.removeItem('ef_stage_chapter');
      sessionStorage.removeItem('element_frontline_ui_session_v1');
    } catch {
      // ignore storage errors
    }
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full bg-[#0b1119] text-slate-100 p-6 text-center">
          <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#121a26] p-6 sm:p-7 shadow-2xl space-y-4">
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-amber-300 tracking-tight">界面发生异常，已自动拦截</h1>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                你的养成档案与最近一次战斗进度已安全保存在本地。可尝试直接恢复画面，或重置界面状态返回主菜单。
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                onClick={this.handleRecover}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs sm:text-sm hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                恢复画面
              </button>
              <button
                onClick={this.handleResetToHome}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium text-xs sm:text-sm hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 transition-colors whitespace-nowrap"
              >
                <Home className="w-4 h-4" />
                返回主菜单
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

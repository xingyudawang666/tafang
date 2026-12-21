import { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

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

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center w-full h-full bg-[#0e141c] text-slate-100 p-6 text-center gap-4">
          <h1 className="text-xl font-bold text-amber-300">界面发生异常，已自动拦截</h1>
          <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
            你的养成档案与最近一次战斗进度已安全保存在本地，点击下方按钮即可尝试继续恢复。
          </p>
          <button
            onClick={this.handleRecover}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            恢复画面
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

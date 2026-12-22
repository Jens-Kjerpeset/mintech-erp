import React from 'react';
import { Button } from '../ui/button';
import { dictionary } from '../../lib/i18n';
import { useAppStore } from '../../store/useAppStore';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class GlobalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Mintech ERP unhandled error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = useAppStore.getState().language;
    const appDict = dictionary[lang].app as Record<string, string>;

    return (
      <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-base)] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[var(--card-bg)] border-4 border-[var(--border-brutal)] p-8 shadow-[8px_8px_0_0_var(--shadow-brutal)] space-y-6">
          <h1 className="text-3xl font-black tracking-widest border-b-4 border-[var(--border-brutal)] pb-3">
            {appDict.error_title}
          </h1>
          <p className="font-bold text-[var(--text-muted)]">{appDict.error_description}</p>
          {this.state.errorMessage && (
            <pre className="p-3 bg-[var(--muted-bg)] border-2 border-[var(--border-brutal)] font-mono text-xs overflow-x-auto">
              {this.state.errorMessage}
            </pre>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => window.location.reload()}>
              {appDict.error_reload}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.assign('/');
              }}
            >
              {appDict.error_home}
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

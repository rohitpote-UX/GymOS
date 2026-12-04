import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

interface InnerProps {
  children: React.ReactNode;
  resetKey: string;
  title: string;
  tryAgainLabel: string;
  goHomeLabel: string;
  onGoHome: () => void;
}

interface InnerState {
  hasError: boolean;
}

class ErrorBoundaryInner extends React.Component<InnerProps, InnerState> {
  state: InnerState = { hasError: false };

  static getDerivedStateFromError(): InnerState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info);
  }

  componentDidUpdate(prevProps: InnerProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="w-full max-w-md mx-auto my-8 p-6 bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-main)] rounded-2xl shadow-lg text-center space-y-4"
      >
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[var(--brand-red-subtle)] text-[var(--semantic-danger)]">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-[var(--text-primary)]">{this.props.title}</h2>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="min-h-[44px] flex-1 px-4 rounded-xl bg-[var(--brand-red)] hover:bg-[var(--brand-red-hover)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{this.props.tryAgainLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onGoHome();
            }}
            className="min-h-[44px] flex-1 px-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card-hover)] text-[var(--text-primary)] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>{this.props.goHomeLabel}</span>
          </button>
        </div>
      </div>
    );
  }
}

export const ErrorBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <ErrorBoundaryInner
      resetKey={`${location.pathname}${location.search}`}
      title={t('error_boundary.title', 'Something went wrong on this screen')}
      tryAgainLabel={t('error_boundary.try_again', 'Try again')}
      goHomeLabel={t('error_boundary.go_home', 'Go to home')}
      onGoHome={() => navigate('/', { replace: true })}
    >
      {children}
    </ErrorBoundaryInner>
  );
};

export default ErrorBoundary;

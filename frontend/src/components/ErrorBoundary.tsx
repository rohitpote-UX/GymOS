import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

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
      <Card
        role="alert"
        padding="lg"
        className="w-full max-w-md mx-auto my-8 text-center space-y-4"
      >
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-ak-danger-tint text-[var(--ak-danger-pill-ink)]">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="ak-title text-ak-ink">{this.props.title}</h2>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Button
            variant="primary"
            size="md"
            fullWidth
            icon={<RefreshCw className="w-4 h-4" />}
            onClick={() => this.setState({ hasError: false })}
          >
            {this.props.tryAgainLabel}
          </Button>
          <Button
            variant="secondary"
            size="md"
            fullWidth
            icon={<Home className="w-4 h-4" />}
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onGoHome();
            }}
          >
            {this.props.goHomeLabel}
          </Button>
        </div>
      </Card>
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

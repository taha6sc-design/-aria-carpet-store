import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled UI Error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#080808] px-6 text-center text-[#F5F3EE]">
          <p className="font-wordmark text-[13px] tracking-[0.22em] text-[#9C815D]">
            ARIA CARPET
          </p>
          <h1 className="mt-4 text-[24px] font-medium">Something went wrong</h1>
          <p className="mt-3 max-w-md text-[14px] leading-[1.8] text-[#B6B1A8]">
            Please reload the page to continue. If the problem persists, contact ARIA CARPET directly.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-8 min-h-[44px] cursor-pointer border border-[#9C815D] px-6 text-[13px] font-medium text-[#F5F3EE] transition-colors hover:bg-[#9C815D] hover:text-[#080808]"
          >
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

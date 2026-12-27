import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** TR-19: the app-root copy; the chart keeps the original default. */
  message?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * First use: wraps the chart (the screen most likely to crash).
 * TR-19 reuses this around the whole app.
 */
export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex flex-col items-center justify-center gap-3 p-8 text-center"
        >
          <p className="text-sm text-gray-400">
            {this.props.message ??
              "The chart hit an unexpected error and couldn't render."}
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="px-4 py-2 rounded bg-blue-600 text-white text-sm font-medium hover:bg-blue-500"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

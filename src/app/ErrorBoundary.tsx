import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** Shown in the message, e.g. the page name. */
  where?: string;
  /** Called by "Try again" (e.g. go back to a safe page). */
  onReset?: () => void;
}

/** Turns a crash in one page into a friendly message instead of a blank window. */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page crashed", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="notice notice-error crash" role="alert">
        <h2 className="notice-title">{this.props.where ? `The ${this.props.where} page hit a problem` : "Something went wrong"}</h2>
        <p>
          This is a bug in the app, not your controller. Try again, or pick another page. If it keeps happening, use{" "}
          <strong>Report a problem</strong> on the About &amp; Help page and say what you clicked.
        </p>
        <details>
          <summary>Details</summary>
          <code>{error.message || String(error)}</code>
        </details>
        <button
          type="button"
          className="btn"
          onClick={() => {
            this.setState({ error: null });
            this.props.onReset?.();
          }}
        >
          Try again
        </button>
      </div>
    );
  }
}

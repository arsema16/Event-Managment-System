import { Component, type ReactNode } from "react";
import { Link } from "react-router-dom";

/** Catches render errors and shows the "500 Server Error" state from System & Error States. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error("UI error:", err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-[960px] px-8 py-16">
        <div className="rounded-[28px] border border-line bg-white px-6 py-20 text-center shadow-card">
          <div className="font-mono text-[56px] font-semibold leading-none text-brand">500</div>
          <h1 className="mt-8 font-display text-[40px] font-bold text-ink">Something went wrong</h1>
          <p className="mx-auto mt-4 max-w-[430px] text-lg text-ink-soft">An unexpected error occurred on our side. Please try again in a moment.</p>
          <div className="mt-8 flex justify-center gap-3">
            <button onClick={() => { this.setState({ failed: false }); window.location.reload(); }} className="rounded-xl bg-brand px-6 py-3.5 font-semibold text-white hover:bg-brand-dark">Try Again</button>
            <Link to="/" onClick={() => this.setState({ failed: false })} className="rounded-xl border border-line bg-surface-alt px-6 py-3.5 font-semibold text-ink">Go Home</Link>
          </div>
        </div>
      </div>
    );
  }
}

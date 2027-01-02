'use client';
// A tool that fails must not take the whole page with it.
//
// Every tool engine is a lazy chunk. If that chunk cannot load (the site
// was updated while the page was open, so the browser asks for a file
// that no longer exists, or the connection drops mid-load), or a tool
// throws while rendering, React would otherwise unmount the entire page:
// title, instructions, related tools and all. This boundary keeps the
// failure inside the tool panel and offers the recovery that actually
// works: reload for a failed download, a fresh start for a tool error.
import { Component, type ReactNode } from 'react';
import Link from 'next/link';
import { toolFailureCopy } from '@/lib/errorLogic';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  attempt: number;
}

export default class ToolErrorBoundary extends Component<Props, State> {
  state: State = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch() {
    // Nothing is reported anywhere: there is no analytics or error
    // tracking on this site, and tool input must never leave the device.
    // The visitor gets the recovery options below instead.
  }

  private retry = () => {
    // Bumping the attempt remounts the tool with fresh state, so a bad
    // input that crashed it is not replayed.
    this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));
  };

  render() {
    const { error, attempt } = this.state;
    if (!error) {
      return <div key={attempt}>{this.props.children}</div>;
    }
    const copy = toolFailureCopy(error);
    return (
      <div className="tool-fallback" role="alert">
        <h2
          className="tool-fallback-heading"
          tabIndex={-1}
          ref={(el) => { el?.focus(); }}
        >
          {copy.heading}
        </h2>
        <p className="muted">{copy.body}</p>
        <div className="tool-actions">
          {copy.reloadFirst ? (
            <>
              <button type="button" className="btn" onClick={() => window.location.reload()}>
                Reload the page
              </button>
              <button type="button" className="btn btn-ghost" onClick={this.retry}>
                Try again
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={this.retry}>
                Try again
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
                Reload the page
              </button>
            </>
          )}
          <Link className="btn btn-ghost" href="/tools/">Browse all tools</Link>
        </div>
      </div>
    );
  }
}

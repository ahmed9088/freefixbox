'use client';
import { useEffect, useRef, useState } from 'react';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is unavailable on non-secure origins and can be
    // denied by permission. Fall back to a temporary selectable field
    // so Copy still works there instead of silently doing nothing.
    try {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand('copy');
      field.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({ text, label = 'Copy result' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // A fresh result should not keep showing the previous Copied state.
  useEffect(() => { setState('idle'); }, [text]);

  const visible = state === 'copied' ? 'Copied'
    : state === 'failed' ? 'Copy failed, select the text manually'
      : label === 'Copy result' ? 'Copy' : label;

  return (
    <button
      type="button"
      className="btn btn-ghost"
      // No aria-label: it would override the visible Copied / Copy
      // failed feedback, so screen readers would never hear it.
      aria-live="polite"
      disabled={!text}
      onClick={async (e) => {
        const button = e.currentTarget;
        const ok = await copyText(text);
        setState(ok ? 'copied' : 'failed');
        // The fallback field takes focus; put it back on the button.
        button.focus();
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setState('idle'), ok ? 1600 : 3200);
      }}
    >
      {visible}
    </button>
  );
}

export function ResetButton({ onReset }: { onReset: () => void }) {
  return <button type="button" className="btn btn-ghost" aria-label="Reset this tool" onClick={onReset}>Reset</button>;
}

export function ErrorBox({ message }: { message: string }) {
  if (!message) return null;
  return <p className="tool-error" role="alert">{message}</p>;
}

export function OutputArea({ id, label, value, rows = 8 }: { id: string; label: string; value: string; rows?: number }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} value={value} readOnly rows={rows} aria-live="polite" placeholder="Your result will appear here." />
    </div>
  );
}

export function Actions({ copyText, onReset, copyLabel }: { copyText: string; onReset: () => void; copyLabel?: string }) {
  return (
    <div className="tool-actions">
      <CopyButton text={copyText} label={copyLabel} />
      <ResetButton onReset={onReset} />
    </div>
  );
}

/** Run a logic function, returning [result, errorMessage] instead of throwing into the UI. */
export function attempt<T>(fn: () => T): [T | null, string] {
  try { return [fn(), '']; } catch (e) { return [null, e instanceof Error ? e.message : 'Something went wrong. Check your input and try again.']; }
}

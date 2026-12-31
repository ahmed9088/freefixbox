'use client';
import { useState } from 'react';

export function CopyButton({ text, label = 'Copy result' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost"
      aria-label={label}
      disabled={!text}
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1600); }
        catch { setCopied(false); }
      }}
    >
      {copied ? 'Copied' : label === 'Copy result' ? 'Copy' : label}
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

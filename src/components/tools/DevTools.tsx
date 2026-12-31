'use client';
import { useEffect, useState } from 'react';
import {
  base64Decode, base64Encode, dateToTimestamp, formatJson, generatePassword, generateUuids,
  timestampToDate, urlDecode, urlEncode,
} from '@/lib/toolLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

function TwoWay({ id, inputLabel, encodeLabel, decodeLabel, encode, decode, placeholder }: {
  id: string; inputLabel: string; encodeLabel: string; decodeLabel: string;
  encode: (s: string) => string; decode: (s: string) => string; placeholder: string;
}) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'encode' | 'decode'>('encode');
  const [result, error] = attempt(() => (text ? (mode === 'encode' ? encode(text) : decode(text)) : ''));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor={`${id}-input`}>{inputLabel}</label>
        <textarea id={`${id}-input`} rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-mode`}>What do you want to do?</label>
        <select id={`${id}-mode`} value={mode} onChange={(e) => setMode(e.target.value as 'encode' | 'decode')}>
          <option value="encode">{encodeLabel}</option>
          <option value="decode">{decodeLabel}</option>
        </select>
      </div>
      <ErrorBox message={error} />
      <OutputArea id={`${id}-output`} label="Result" value={result ?? ''} rows={7} />
      <Actions copyText={result ?? ''} onReset={() => { setText(''); setMode('encode'); }} />
    </div>
  );
}

export function Base64Tool() {
  return <TwoWay id="b64" inputLabel="Text or Base64" encodeLabel="Encode to Base64" decodeLabel="Decode from Base64"
    encode={base64Encode} decode={base64Decode} placeholder="Type plain text to encode, or paste Base64 and choose Decode." />;
}

export function UrlEncoderTool() {
  return <TwoWay id="url" inputLabel="Text or encoded URL part" encodeLabel="Encode for a URL" decodeLabel="Decode back to text"
    encode={urlEncode} decode={urlDecode} placeholder="e.g. free tools & guides" />;
}

export function JsonFormatter() {
  const [text, setText] = useState('');
  const [indent, setIndent] = useState('2');
  const [result, error] = attempt(() => (text.trim() ? formatJson(text, Number(indent)) : ''));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="json-input">Your JSON</label>
        <textarea id="json-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"name":"FreeFixBox","free":true}' spellCheck={false} />
      </div>
      <div className="field">
        <label htmlFor="json-indent">Formatting</label>
        <select id="json-indent" value={indent} onChange={(e) => setIndent(e.target.value)}>
          <option value="2">Pretty, 2 spaces</option>
          <option value="4">Pretty, 4 spaces</option>
          <option value="0">Minified, one line</option>
        </select>
      </div>
      {text.trim() && !error && <p className="muted" aria-live="polite">Valid JSON.</p>}
      <ErrorBox message={error} />
      <OutputArea id="json-output" label="Formatted JSON" value={result ?? ''} rows={9} />
      <Actions copyText={result ?? ''} onReset={() => { setText(''); setIndent('2'); }} />
    </div>
  );
}

export function UuidGenerator() {
  const [count, setCount] = useState('5');
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const generate = () => {
    const [result, err] = attempt(() => generateUuids(Number(count)));
    setIds(result ?? []); setError(err);
  };
  useEffect(generate, []); // first batch on load
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="uuid-count">How many UUIDs? (1 to 100)</label>
        <input id="uuid-count" type="number" min={1} max={100} value={count} onChange={(e) => setCount(e.target.value)} />
      </div>
      <ErrorBox message={error} />
      <OutputArea id="uuid-output" label="Version 4 UUIDs" value={ids.join('\n')} rows={Math.min(12, Math.max(3, ids.length))} />
      <div className="tool-actions">
        <button type="button" className="btn" onClick={generate}>Generate new UUIDs</button>
      </div>
      <Actions copyText={ids.join('\n')} onReset={() => { setCount('5'); setIds([]); setError(''); }} />
    </div>
  );
}

export function PasswordGenerator() {
  const [length, setLength] = useState('16');
  const [options, setOptions] = useState({ lower: true, upper: true, digits: true, symbols: true });
  const [result, setResult] = useState<{ password: string; entropyBits: number; strength: string } | null>(null);
  const [error, setError] = useState('');
  const generate = () => {
    const [value, err] = attempt(() => generatePassword({ length: Number(length), ...options }));
    setResult(value); setError(err);
  };
  useEffect(generate, []); // one ready on load
  const toggle = (key: keyof typeof options) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setOptions((o) => ({ ...o, [key]: e.target.checked }));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="pw-length">Length (4 to 128 characters)</label>
        <input id="pw-length" type="number" min={4} max={128} value={length} onChange={(e) => setLength(e.target.value)} />
      </div>
      <fieldset className="field">
        <legend>Include</legend>
        <label className="check"><input type="checkbox" checked={options.lower} onChange={toggle('lower')} /> Small letters (abc)</label>
        <label className="check"><input type="checkbox" checked={options.upper} onChange={toggle('upper')} /> Capital letters (ABC)</label>
        <label className="check"><input type="checkbox" checked={options.digits} onChange={toggle('digits')} /> Numbers (123)</label>
        <label className="check"><input type="checkbox" checked={options.symbols} onChange={toggle('symbols')} /> Symbols (!@#)</label>
      </fieldset>
      <ErrorBox message={error} />
      <OutputArea id="pw-output" label="Your password" value={result?.password ?? ''} rows={2} />
      {result && <p className="muted" aria-live="polite">Strength: {result.strength} (about {result.entropyBits} bits). Generated on your device and never sent anywhere.</p>}
      <div className="tool-actions">
        <button type="button" className="btn" onClick={generate}>Generate new password</button>
      </div>
      <Actions copyText={result?.password ?? ''} onReset={() => { setLength('16'); setOptions({ lower: true, upper: true, digits: true, symbols: true }); setResult(null); setError(''); }} />
    </div>
  );
}

export function TimestampConverter() {
  const [stamp, setStamp] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [fromStamp, stampError] = attempt(() => (stamp.trim() ? timestampToDate(stamp) : null));
  const [fromDate, dateError] = attempt(() => (dateValue ? dateToTimestamp(dateValue) : null));
  const stampText = fromStamp ? `Your local time: ${fromStamp.local}\nUTC: ${fromStamp.utc}\nISO 8601: ${fromStamp.iso}` : '';
  const dateText = fromDate ? `Unix seconds: ${fromDate.seconds}\nUnix milliseconds: ${fromDate.milliseconds}\nISO 8601: ${fromDate.iso}` : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="ts-input">Unix timestamp (seconds or milliseconds)</label>
        <input id="ts-input" inputMode="numeric" value={stamp} onChange={(e) => setStamp(e.target.value)} placeholder="1735689600" />
      </div>
      <button type="button" className="btn btn-ghost" onClick={() => setStamp(String(Math.floor(Date.now() / 1000)))}>Use the current time</button>
      <ErrorBox message={stampError} />
      <OutputArea id="ts-output" label="That moment in time" value={stampText} rows={3} />
      <div className="field">
        <label htmlFor="ts-date">Or pick a date and time</label>
        <input id="ts-date" type="datetime-local" value={dateValue} onChange={(e) => setDateValue(e.target.value)} />
      </div>
      <ErrorBox message={dateError} />
      <OutputArea id="ts-date-output" label="Its Unix timestamp" value={dateText} rows={3} />
      <Actions copyText={stampText || dateText} onReset={() => { setStamp(''); setDateValue(''); }} />
    </div>
  );
}

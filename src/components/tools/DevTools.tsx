'use client';
import { useEffect, useState } from 'react';
import { dateToTimestamp, timestampToDate } from '@/lib/toolLogic';
import { minifyCss } from '@/lib/wave5Logic';
import {
  CRON_PRESETS, HASH_ALGORITHMS, base64Text, base64ToBytes, beautifyCss, bytesToBase64,
  decodeJwtDetailed, explainCronDev, formatDigest, generateMetaTags, generateSecrets,
  generateUuidsDev, hashBytes, processJson, urlCodec, urlParts,
} from '@/lib/devLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

function Select({ id, label, value, onChange, options }: {
  id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
}
function download(bytes: BlobPart | Uint8Array, name: string, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------------- JSON ---------------- */
export function JsonFormatter() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState('format');
  const [indent, setIndent] = useState('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [r, error] = attempt(() => (text.trim()
    ? processJson(text, { mode, indent: indent === 'tab' ? 'tab' : Number(indent), sortKeys }) : null));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="json-input">Your JSON</label>
        <textarea id="json-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"name":"FreeFixBox","free":true}' spellCheck={false} />
      </div>
      <div className="field-row">
        <Select id="json-mode" label="What do you want to do?" value={mode} onChange={setMode} options={[
          ['format', 'Format (pretty print)'], ['minify', 'Minify (one line)'], ['validate', 'Validate only'],
        ]} />
        {mode === 'format' && (
          <Select id="json-indent" label="Indent" value={indent} onChange={setIndent} options={[
            ['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab'],
          ]} />
        )}
      </div>
      {mode !== 'validate' && <Check label="Sort object keys A to Z (also inside nested objects)" checked={sortKeys} onChange={setSortKeys} />}
      {r && mode !== 'validate' && <p className="muted" aria-live="polite">Valid JSON: {r.stats.type}, {r.stats.keys} keys total.</p>}
      <ErrorBox message={error} />
      <OutputArea id="json-output" label={mode === 'validate' ? 'Validation report' : 'Result JSON'} value={r?.output ?? ''} rows={9} />
      <Actions copyText={r?.output ?? ''} onReset={() => { setText(''); setMode('format'); setIndent('2'); setSortKeys(false); }} />
    </div>
  );
}

/* ---------------- Base64 ---------------- */
export function Base64Tool() {
  const [source, setSource] = useState('text');
  const [direction, setDirection] = useState('encode');
  const [text, setText] = useState('');
  const [urlSafe, setUrlSafe] = useState(false);
  const [padding, setPadding] = useState(true);
  const [wrap, setWrap] = useState('0');
  const [asDataUrl, setAsDataUrl] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileOut, setFileOut] = useState('');
  const [fileError, setFileError] = useState('');
  const [fileName, setFileName] = useState('decoded-file');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setFileOut(''); setFileError('');
      if (source !== 'file' || direction !== 'encode' || !file) return;
      if (file.size > 10 * 1024 * 1024) { setFileError('That file is over 10 MB. Base64 would make a very large text block; pick a smaller file.'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const encoded = bytesToBase64(bytes, { urlSafe, padding });
        if (!cancelled) setFileOut(asDataUrl ? `data:${file.type || 'application/octet-stream'};base64,${encoded}` : encoded);
      } catch { if (!cancelled) setFileError('That file could not be read on this device.'); }
    })();
    return () => { cancelled = true; };
  }, [source, direction, file, urlSafe, padding, asDataUrl]);

  const [textOut, textError] = attempt(() => (text && (source === 'text' || direction === 'decode')
    ? base64Text(text, { direction, urlSafe, padding, wrap: Number(wrap) }) : ''));
  const [decodedBytes] = attempt(() => (direction === 'decode' && text.trim() ? base64ToBytes(text) : null));
  const output = source === 'file' && direction === 'encode' ? fileOut : (textOut ?? '');
  const error = source === 'file' && direction === 'encode' ? fileError : textError;
  return (
    <div className="tool">
      <div className="field-row">
        <Select id="b64-source" label="Input" value={source} onChange={setSource} options={[['text', 'Text'], ['file', 'File (encode only)']]} />
        <Select id="b64-direction" label="What do you want to do?" value={direction} onChange={setDirection} options={[
          ['encode', 'Encode to Base64'], ['decode', 'Decode from Base64'],
        ]} />
      </div>
      {source === 'text' || direction === 'decode' ? (
        <div className="field">
          <label htmlFor="b64-input">{direction === 'encode' ? 'Text to encode' : 'Base64 to decode (standard or URL-safe)'}</label>
          <textarea id="b64-input" rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false}
            placeholder={direction === 'encode' ? 'Type plain text. Urdu and emoji work too.' : 'Paste Base64 here.'} />
        </div>
      ) : (
        <div className="field">
          <label htmlFor="b64-file">File to encode (up to 10 MB, never uploaded)</label>
          <input id="b64-file" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {file && <p className="muted">{file.name}, {(file.size / 1024).toFixed(1)} KB</p>}
        </div>
      )}
      {direction === 'encode' && (
        <>
          <Check label="URL-safe alphabet (- and _ instead of + and /)" checked={urlSafe} onChange={setUrlSafe} />
          <Check label="Keep = padding at the end" checked={padding} onChange={setPadding} />
          {source === 'text' && (
            <Select id="b64-wrap" label="Wrap lines at" value={wrap} onChange={setWrap} options={[
              ['0', 'Do not wrap'], ['64', '64 characters (MIME)'], ['76', '76 characters'],
            ]} />
          )}
          {source === 'file' && <Check label="Output as a data URL (for embedding in HTML or CSS)" checked={asDataUrl} onChange={setAsDataUrl} />}
        </>
      )}
      <ErrorBox message={error} />
      <OutputArea id="b64-output" label="Result" value={output} rows={7} />
      {direction === 'decode' && decodedBytes && (
        <div className="field-row">
          <div className="field">
            <label htmlFor="b64-filename">Save decoded bytes as</label>
            <input id="b64-filename" type="text" value={fileName} onChange={(e) => setFileName(e.target.value)} />
          </div>
          <button type="button" className="btn btn-ghost" onClick={() => download(decodedBytes, fileName.trim() || 'decoded-file')}>
            Download decoded file ({decodedBytes.length} bytes)
          </button>
        </div>
      )}
      <Actions copyText={output} onReset={() => { setText(''); setFile(null); setDirection('encode'); setSource('text'); setUrlSafe(false); setPadding(true); setWrap('0'); setAsDataUrl(false); }} />
    </div>
  );
}

/* ---------------- URL encoder ---------------- */
export function UrlEncoderTool() {
  const [text, setText] = useState('');
  const [direction, setDirection] = useState('encode');
  const [kind, setKind] = useState('component');
  const [result, error] = attempt(() => (text ? urlCodec(text, { direction, kind }) : ''));
  const parts = text ? urlParts(text) : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="url-input">Text or URL</label>
        <textarea id="url-input" rows={5} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder="e.g. free tools & guides, or https://example.com/search?q=chai biscuit" />
      </div>
      <div className="field-row">
        <Select id="url-direction" label="What do you want to do?" value={direction} onChange={setDirection} options={[
          ['encode', 'Encode'], ['decode', 'Decode'],
        ]} />
        <Select id="url-kind" label="Encoding type" value={kind} onChange={setKind} options={[
          ['component', 'Component (one value, encodes & = ? /)'],
          ['full', 'Full URL (keeps : / ? & = working)'],
          ['form', 'Form data (space becomes +)'],
        ]} />
      </div>
      <ErrorBox message={error} />
      <OutputArea id="url-output" label="Result" value={result ?? ''} rows={5} />
      {parts && <OutputArea id="url-parts" label="URL parts (decoded view)" value={parts} rows={6} />}
      <Actions copyText={result ?? ''} onReset={() => { setText(''); setDirection('encode'); setKind('component'); }} />
    </div>
  );
}

/* ---------------- UUID ---------------- */
export function UuidGenerator() {
  const [count, setCount] = useState('5');
  const [version, setVersion] = useState('4');
  const [format, setFormat] = useState('standard');
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const generate = () => {
    const [result, err] = attempt(() => generateUuidsDev({ count: Number(count), version, format }));
    setIds(result ?? []); setError(err);
  };
  useEffect(generate, []); // first batch on load
  const notes: Record<string, string> = {
    '4': 'Version 4 is fully random. Best general choice for IDs.',
    '7': 'Version 7 starts with the current time, so IDs sort in creation order. Good for database keys.',
    '1': 'Version 1 is time based with a random node ID (not your real MAC address).',
    nil: 'The nil UUID is all zeros, used as a placeholder or empty value.',
  };
  return (
    <div className="tool">
      <div className="field-row">
        <Select id="uuid-version" label="UUID version" value={version} onChange={setVersion} options={[
          ['4', 'Version 4, random'], ['7', 'Version 7, time ordered'], ['1', 'Version 1, time based'], ['nil', 'Nil (all zeros)'],
        ]} />
        <Select id="uuid-format" label="Format" value={format} onChange={setFormat} options={[
          ['standard', 'Standard lowercase'], ['upper', 'Uppercase'], ['no-hyphens', 'No hyphens'],
          ['braces', 'Braces {…}'], ['urn', 'URN (urn:uuid:…)'],
        ]} />
        <div className="field">
          <label htmlFor="uuid-count">How many? (1 to 100)</label>
          <input id="uuid-count" type="number" min={1} max={100} value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
      </div>
      <p className="muted">{notes[version]}</p>
      <ErrorBox message={error} />
      <OutputArea id="uuid-output" label="Your UUIDs" value={ids.join('\n')} rows={Math.min(12, Math.max(3, ids.length))} />
      <div className="tool-actions">
        <button type="button" className="btn" onClick={generate}>Generate new UUIDs</button>
        <button type="button" className="btn btn-ghost" disabled={!ids.length} onClick={() => download(ids.join('\n'), 'uuids.txt', 'text/plain')}>Download .txt</button>
      </div>
      <Actions copyText={ids.join('\n')} onReset={() => { setCount('5'); setVersion('4'); setFormat('standard'); setIds([]); setError(''); }} />
    </div>
  );
}

/* ---------------- Password / passphrase / PIN ---------------- */
export function PasswordGenerator() {
  const [mode, setMode] = useState('password');
  const [count, setCount] = useState('1');
  const [length, setLength] = useState('16');
  const [pinLength, setPinLength] = useState('6');
  const [options, setOptions] = useState({ lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false });
  const [words, setWords] = useState('5');
  const [separator, setSeparator] = useState('-');
  const [capitalize, setCapitalize] = useState(true);
  const [addNumber, setAddNumber] = useState(true);
  const [result, setResult] = useState<{ secrets: string[]; entropyBits: number; strength: string } | null>(null);
  const [error, setError] = useState('');
  const generate = () => {
    const [value, err] = attempt(() => generateSecrets({
      mode, count: Number(count), length: Number(mode === 'pin' ? pinLength : length), ...options,
      words: Number(words), separator, capitalize, addNumber,
    }));
    setResult(value); setError(err);
  };
  useEffect(generate, []); // one ready on load
  const toggle = (key: keyof typeof options) => (v: boolean) => setOptions((o) => ({ ...o, [key]: v }));
  return (
    <div className="tool">
      <div className="field-row">
        <Select id="pw-mode" label="Type" value={mode} onChange={setMode} options={[
          ['password', 'Password'], ['passphrase', 'Passphrase (easy to type)'], ['pin', 'PIN (numbers only)'],
        ]} />
        <div className="field">
          <label htmlFor="pw-count">How many? (1 to 20)</label>
          <input id="pw-count" type="number" min={1} max={20} value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
      </div>
      {mode === 'password' && (
        <>
          <div className="field">
            <label htmlFor="pw-length">Length (4 to 128 characters)</label>
            <input id="pw-length" type="number" min={4} max={128} value={length} onChange={(e) => setLength(e.target.value)} />
          </div>
          <fieldset className="field">
            <legend>Include</legend>
            <Check label="Small letters (abc)" checked={options.lower} onChange={toggle('lower')} />
            <Check label="Capital letters (ABC)" checked={options.upper} onChange={toggle('upper')} />
            <Check label="Numbers (123)" checked={options.digits} onChange={toggle('digits')} />
            <Check label="Symbols (!@#)" checked={options.symbols} onChange={toggle('symbols')} />
            <Check label="Exclude look-alike characters (0 O 1 l I)" checked={options.excludeAmbiguous} onChange={toggle('excludeAmbiguous')} />
          </fieldset>
        </>
      )}
      {mode === 'passphrase' && (
        <>
          <div className="field-row">
            <div className="field">
              <label htmlFor="pw-words">Words (3 to 10)</label>
              <input id="pw-words" type="number" min={3} max={10} value={words} onChange={(e) => setWords(e.target.value)} />
            </div>
            <Select id="pw-separator" label="Separator" value={separator} onChange={setSeparator} options={[
              ['-', 'Hyphen -'], ['_', 'Underscore _'], ['.', 'Dot .'], [' ', 'Space'],
            ]} />
          </div>
          <Check label="Capitalize each word" checked={capitalize} onChange={setCapitalize} />
          <Check label="Add a random number at the end" checked={addNumber} onChange={setAddNumber} />
        </>
      )}
      {mode === 'pin' && (
        <div className="field">
          <label htmlFor="pw-pin-length">PIN length (4 to 12 digits)</label>
          <input id="pw-pin-length" type="number" min={4} max={12} value={pinLength} onChange={(e) => setPinLength(e.target.value)} />
          <p className="muted">A PIN alone is weak. Only use one where the service also limits guesses or adds a second factor.</p>
        </div>
      )}
      <ErrorBox message={error} />
      <OutputArea id="pw-output" label={mode === 'pin' ? 'Your PIN' : mode === 'passphrase' ? 'Your passphrase' : 'Your password'}
        value={result?.secrets.join('\n') ?? ''} rows={Math.max(2, result?.secrets.length ?? 2)} />
      {result && <p className="muted" aria-live="polite">Strength: {result.strength} (about {result.entropyBits} bits each). Generated on your device and never sent anywhere.</p>}
      <div className="tool-actions">
        <button type="button" className="btn" onClick={generate}>Generate new</button>
      </div>
      <Actions copyText={result?.secrets.join('\n') ?? ''} onReset={() => {
        setMode('password'); setCount('1'); setLength('16'); setPinLength('6'); setWords('5'); setSeparator('-');
        setCapitalize(true); setAddNumber(true);
        setOptions({ lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false });
        setResult(null); setError('');
      }} />
    </div>
  );
}

/* ---------------- Timestamp (unchanged behaviour) ---------------- */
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

/* ---------------- Hash ---------------- */
export function HashGenerator() {
  const [source, setSource] = useState('text');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [algos, setAlgos] = useState<string[]>(['SHA-256']);
  const [format, setFormat] = useState('hex');
  const [expected, setExpected] = useState('');
  const [hashes, setHashes] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setHashes(''); setError('');
      if (!algos.length) { setError('Tick at least one algorithm.'); return; }
      const hasInput = source === 'text' ? text.length > 0 : !!file;
      if (!hasInput) return;
      try {
        const bytes = source === 'text' ? new TextEncoder().encode(text) : new Uint8Array(await file!.arrayBuffer());
        const digests = await hashBytes(bytes, algos);
        if (!cancelled) setHashes(algos.map((a) => `${a}: ${formatDigest(digests[a], format)}`).join('\n'));
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : 'Hashing failed in this browser.'); }
    })();
    return () => { cancelled = true; };
  }, [source, text, file, algos, format]);
  const toggleAlgo = (algo: string) => (v: boolean) =>
    setAlgos((list) => (v ? HASH_ALGORITHMS.filter((a) => a === algo || list.includes(a)) : list.filter((a) => a !== algo)));
  const expectedClean = expected.trim().toLowerCase().replace(/^[a-z0-9-]+:\s*/, '').replace(/\s+/g, '');
  const match = expectedClean && hashes
    ? hashes.split('\n').some((line) => line.split(': ')[1]?.toLowerCase().replace(/\s+/g, '') === expectedClean)
    : null;
  return (
    <div className="tool">
      <Select id="hash-source" label="What do you want to hash?" value={source} onChange={setSource} options={[
        ['text', 'Text'], ['file', 'A file (checksum, never uploaded)'],
      ]} />
      {source === 'text' ? (
        <div className="field">
          <label htmlFor="hash-input">Text to hash</label>
          <textarea id="hash-input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text. Hashing happens on your device." />
        </div>
      ) : (
        <div className="field">
          <label htmlFor="hash-file">File to hash</label>
          <input id="hash-file" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {file && <p className="muted">{file.name}, {(file.size / 1024).toFixed(1)} KB</p>}
        </div>
      )}
      <fieldset className="field">
        <legend>Algorithms</legend>
        {HASH_ALGORITHMS.map((algo) => (
          <Check key={algo} label={algo === 'MD5' || algo === 'SHA-1' ? `${algo} (legacy, not for security)` : algo}
            checked={algos.includes(algo)} onChange={toggleAlgo(algo)} />
        ))}
      </fieldset>
      <Select id="hash-format" label="Output format" value={format} onChange={setFormat} options={[
        ['hex', 'Hex (lowercase)'], ['upper', 'Hex (uppercase)'], ['base64', 'Base64'], ['base64url', 'Base64URL'],
      ]} />
      <ErrorBox message={error} />
      <OutputArea id="hash-output" label="Hashes" value={hashes} rows={Math.max(3, algos.length + 1)} />
      <div className="field">
        <label htmlFor="hash-expected">Verify against an expected hash (optional)</label>
        <input id="hash-expected" type="text" value={expected} onChange={(e) => setExpected(e.target.value)} spellCheck={false} placeholder="Paste the published checksum" />
      </div>
      {match !== null && (
        <p className="muted" aria-live="polite">{match ? 'Match: one of the hashes above equals the expected value.' : 'No match: none of the hashes above equals the expected value. Check the algorithm and format.'}</p>
      )}
      <Actions copyText={hashes} onReset={() => { setText(''); setFile(null); setSource('text'); setAlgos(['SHA-256']); setFormat('hex'); setExpected(''); }} />
    </div>
  );
}

/* ---------------- JWT ---------------- */
export function JwtDecoder() {
  const [token, setToken] = useState('');
  const [section, setSection] = useState('all');
  const [r, error] = attempt(() => (token.trim() ? decodeJwtDetailed(token) : null));
  const sections: Record<string, string> = r ? {
    header: JSON.stringify(r.header, null, 2),
    payload: JSON.stringify(r.payload, null, 2),
    claims: r.claims.join('\n') || 'No claims in the payload.',
    signature: `Signature (Base64URL):\n${r.signature || '(empty)'}\n\nDecoded length: ${r.signatureBytes} bytes.\nThis tool cannot verify the signature without the secret or public key.`,
    all: `Header:\n${JSON.stringify(r.header, null, 2)}\n\nPayload:\n${JSON.stringify(r.payload, null, 2)}\n\nClaims explained:\n${r.claims.join('\n')}\n\n${r.notes.join('\n')}`,
  } : {};
  const output = r ? sections[section] : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="jwt-input">JWT token</label>
        <textarea id="jwt-input" rows={5} value={token} onChange={(e) => setToken(e.target.value)} spellCheck={false} placeholder="eyJhbGciOi..." />
      </div>
      <Select id="jwt-section" label="Show" value={section} onChange={setSection} options={[
        ['all', 'Everything'], ['header', 'Header only'], ['payload', 'Payload only'],
        ['claims', 'Claims explained (dates in plain words)'], ['signature', 'Signature part'],
      ]} />
      <p className="muted">Decoding happens in your browser and the token is never sent anywhere. Decoding is not signature verification, so never trust a token just because it decodes.</p>
      <ErrorBox message={error} />
      <OutputArea id="jwt-output" label="Decoded token" value={output} rows={12} />
      <Actions copyText={output} onReset={() => { setToken(''); setSection('all'); }} />
    </div>
  );
}

/* ---------------- Cron ---------------- */
export function CronExplainer() {
  const [expression, setExpression] = useState('30 9 * * 1-5');
  const [preset, setPreset] = useState('custom');
  const [count, setCount] = useState('5');
  const [r, error] = attempt(() => (expression.trim() ? explainCronDev(expression, { count: Number(count) }) : null));
  const output = r ? `${r.summary}\n\nField by field:\n${r.breakdown.map((b) => `- ${b}`).join('\n')}\n\nNext ${r.next.length} runs (your time zone):\n${r.next.map((d) => new Date(d).toLocaleString()).join('\n')}` : '';
  return (
    <div className="tool">
      <Select id="cron-preset" label="Start from a preset" value={preset} onChange={(v) => {
        setPreset(v); if (v !== 'custom') setExpression(v);
      }} options={[['custom', 'Custom expression'], ...CRON_PRESETS.map(([label, expr]): [string, string] => [expr, `${label} (${expr})`])]} />
      <div className="field">
        <label htmlFor="cron-input">Cron expression (minute hour day month weekday, names like MON and JAN work, @daily too)</label>
        <input id="cron-input" type="text" value={expression} spellCheck={false}
          onChange={(e) => { setExpression(e.target.value); setPreset('custom'); }} placeholder="30 9 * * 1-5" />
      </div>
      <Select id="cron-count" label="Next runs to show" value={count} onChange={setCount} options={[
        ['5', 'Next 5'], ['10', 'Next 10'], ['20', 'Next 20'],
      ]} />
      <ErrorBox message={error} />
      <OutputArea id="cron-output" label="What it means and next runs" value={output} rows={14} />
      <Actions copyText={output} onReset={() => { setExpression(''); setPreset('custom'); setCount('5'); }} />
    </div>
  );
}

/* ---------------- Meta tags ---------------- */
export function MetaTagGenerator() {
  const [fields, setFields] = useState({ title: '', description: '', url: '', image: '', siteName: '', author: '', twitterHandle: '', themeColor: '', locale: 'en_US' });
  const [preset, setPreset] = useState('website');
  const [set, setSet] = useState('all');
  const [indexable, setIndexable] = useState(true);
  const setField = (key: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));
  const [r, error] = attempt(() => (fields.title || fields.description
    ? generateMetaTags({ ...fields, preset, set, indexable }) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <Select id="meta-preset" label="Page type preset" value={preset} onChange={setPreset} options={[
          ['website', 'Website / homepage'], ['article', 'Article / blog post'], ['product', 'Product'],
          ['profile', 'Profile'], ['video', 'Video'],
        ]} />
        <Select id="meta-set" label="Tag set" value={set} onChange={setSet} options={[
          ['all', 'All tags'], ['basic', 'Basic SEO only'], ['opengraph', 'Open Graph only (Facebook, WhatsApp, LinkedIn)'],
          ['twitter', 'Twitter / X only'],
        ]} />
      </div>
      <div className="field">
        <label htmlFor="meta-title">Page title ({fields.title.length} characters)</label>
        <input id="meta-title" type="text" value={fields.title} onChange={setField('title')} />
      </div>
      <div className="field">
        <label htmlFor="meta-description">Page description ({fields.description.length} characters)</label>
        <textarea id="meta-description" rows={3} value={fields.description} onChange={setField('description')} placeholder="One or two plain sentences about the page." />
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="meta-url">Page URL (optional)</label>
          <input id="meta-url" type="url" value={fields.url} onChange={setField('url')} placeholder="https://example.com/page" /></div>
        <div className="field"><label htmlFor="meta-image">Share image URL, 1200 x 630 (optional)</label>
          <input id="meta-image" type="url" value={fields.image} onChange={setField('image')} placeholder="https://example.com/og.png" /></div>
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="meta-site">Site name (optional)</label>
          <input id="meta-site" type="text" value={fields.siteName} onChange={setField('siteName')} /></div>
        <div className="field"><label htmlFor="meta-author">Author (optional)</label>
          <input id="meta-author" type="text" value={fields.author} onChange={setField('author')} /></div>
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="meta-twitter">Twitter / X handle (optional)</label>
          <input id="meta-twitter" type="text" value={fields.twitterHandle} onChange={setField('twitterHandle')} placeholder="@yourhandle" /></div>
        <div className="field"><label htmlFor="meta-locale">Locale</label>
          <input id="meta-locale" type="text" value={fields.locale} onChange={setField('locale')} placeholder="en_US" /></div>
        <div className="field"><label htmlFor="meta-theme">Theme colour (optional)</label>
          <input id="meta-theme" type="color" value={fields.themeColor || '#0b2a4a'} onChange={setField('themeColor')} /></div>
      </div>
      <Check label="Allow search engines to index this page" checked={indexable} onChange={setIndexable} />
      <ErrorBox message={error} />
      {r && r.warnings.length > 0 && (
        <ul className="muted" aria-live="polite">{r.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
      )}
      <OutputArea id="meta-output" label="Meta tags to paste in your head" value={r?.tags ?? ''} rows={14} />
      <Actions copyText={r?.tags ?? ''} onReset={() => {
        setFields({ title: '', description: '', url: '', image: '', siteName: '', author: '', twitterHandle: '', themeColor: '', locale: 'en_US' });
        setPreset('website'); setSet('all'); setIndexable(true);
      }} />
    </div>
  );
}

/* ---------------- CSS minify / beautify ---------------- */
export function CssMinifier() {
  const [css, setCss] = useState('');
  const [mode, setMode] = useState('minify');
  const [indent, setIndent] = useState('2');
  const [r, error] = attempt(() => {
    if (!css.trim()) return null;
    if (mode === 'beautify') {
      const out = beautifyCss(css, { indent });
      return { css: out, note: `Formatted: ${css.length} to ${out.length} characters.` };
    }
    const m = minifyCss(css);
    return { css: m.css, note: `Original ${m.originalSize} chars, minified ${m.minifiedSize} chars, saved ${m.savingPercent}%.` };
  });
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="css-input">CSS</label>
        <textarea id="css-input" rows={9} value={css} onChange={(e) => setCss(e.target.value)} spellCheck={false}
          placeholder={'.card {\n  color: #0b2a4a;\n  margin: 0px;\n}'} />
      </div>
      <div className="field-row">
        <Select id="css-mode" label="What do you want to do?" value={mode} onChange={setMode} options={[
          ['minify', 'Minify (smaller file)'], ['beautify', 'Beautify (readable formatting)'],
        ]} />
        {mode === 'beautify' && (
          <Select id="css-indent" label="Indent" value={indent} onChange={setIndent} options={[
            ['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab'],
          ]} />
        )}
      </div>
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">{r.note}</p>}
      <OutputArea id="css-output" label={mode === 'minify' ? 'Minified CSS' : 'Formatted CSS'} value={r?.css ?? ''} rows={8} />
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" disabled={!r?.css}
          onClick={() => download(r!.css, mode === 'minify' ? 'styles.min.css' : 'styles.css', 'text/css')}>
          Download CSS file
        </button>
      </div>
      <Actions copyText={r?.css ?? ''} onReset={() => { setCss(''); setMode('minify'); setIndent('2'); }} />
    </div>
  );
}

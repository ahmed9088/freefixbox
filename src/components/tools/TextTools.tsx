'use client';
import { useMemo, useState } from 'react';
import { convertCase, countText, dedupeLines, loremIpsum, slugify } from '@/lib/toolLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

export function WordCounter() {
  const [text, setText] = useState('');
  const stats = useMemo(() => countText(text), [text]);
  const summary = `Words: ${stats.words}\nCharacters: ${stats.characters}\nCharacters without spaces: ${stats.charactersNoSpaces}\nSentences: ${stats.sentences}\nParagraphs: ${stats.paragraphs}\nLines: ${stats.lines}\nReading time: about ${stats.readingMinutes} minute${stats.readingMinutes === 1 ? '' : 's'}`;
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="wc-input">Your text</label>
        <textarea id="wc-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste your text here. Counting happens instantly, in your browser." aria-describedby="wc-stats" />
      </div>
      <dl className="stat-grid" id="wc-stats" aria-live="polite">
        {[['Words', stats.words], ['Characters', stats.characters], ['Without spaces', stats.charactersNoSpaces], ['Sentences', stats.sentences], ['Paragraphs', stats.paragraphs], ['Reading time', `${stats.readingMinutes} min`]].map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <Actions copyText={text ? summary : ''} onReset={() => setText('')} />
    </div>
  );
}

const CASE_MODES: [string, string][] = [
  ['sentence', 'Sentence case'], ['title', 'Title Case'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'],
  ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['alternating', 'aLtErNaTiNg'],
];

export function CaseConverter() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState('sentence');
  const [result, error] = attempt(() => (text ? convertCase(text, mode) : ''));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="cc-input">Your text</label>
        <textarea id="cc-input" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste text to convert." />
      </div>
      <div className="field">
        <label htmlFor="cc-mode">Convert to</label>
        <select id="cc-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          {CASE_MODES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="cc-output" label="Result" value={result ?? ''} rows={7} />
      <Actions copyText={result ?? ''} onReset={() => { setText(''); setMode('sentence'); }} />
    </div>
  );
}

export function SlugGenerator() {
  const [text, setText] = useState('');
  const lines = text.split('\n').map((line) => slugify(line)).filter(Boolean);
  const result = lines.join('\n');
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="slug-input">Title or heading (one per line for several slugs)</label>
        <textarea id="slug-input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="My First Blog Post: 10 Easy Tips!" />
      </div>
      <OutputArea id="slug-output" label="URL slug" value={result} rows={5} />
      <Actions copyText={result} onReset={() => setText('')} />
    </div>
  );
}

export function RemoveDuplicateLines() {
  const [text, setText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [result, error] = attempt(() => (text ? dedupeLines(text, { caseSensitive }) : null));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="dup-input">Your list, one item per line</label>
        <textarea id="dup-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={'apple\nbanana\napple'} />
      </div>
      <label className="check"><input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} /> Treat capital and small letters as different</label>
      <ErrorBox message={error} />
      {result && <p className="muted" aria-live="polite">Kept {result.kept} line{result.kept === 1 ? '' : 's'}, removed {result.removed} duplicate or empty line{result.removed === 1 ? '' : 's'}.</p>}
      <OutputArea id="dup-output" label="Clean list" value={result?.text ?? ''} rows={9} />
      <Actions copyText={result?.text ?? ''} onReset={() => { setText(''); setCaseSensitive(false); }} />
    </div>
  );
}

export function LoremIpsumGenerator() {
  const [paragraphs, setParagraphs] = useState('3');
  const [sentences, setSentences] = useState('4');
  const [nonce, setNonce] = useState(0);
  const [seedBase] = useState(() => Math.floor(Math.random() * 1000000000));
  const [result, error] = attempt(() => loremIpsum(Number(paragraphs), Number(sentences), seedBase + nonce * 7919));
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="lorem-p">Paragraphs</label><input id="lorem-p" type="number" min={1} max={20} value={paragraphs} onChange={(e) => setParagraphs(e.target.value)} /></div>
        <div className="field"><label htmlFor="lorem-s">Sentences per paragraph</label><input id="lorem-s" type="number" min={1} max={12} value={sentences} onChange={(e) => setSentences(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="lorem-output" label="Placeholder text" value={result ?? ''} rows={10} />
      <div className="tool-actions">
        <button type="button" className="btn" onClick={() => setNonce((n) => n + 1)}>Generate again</button>
      </div>
      <Actions copyText={result ?? ''} onReset={() => { setParagraphs('3'); setSentences('4'); }} />
    </div>
  );
}

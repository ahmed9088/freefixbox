'use client';
import { useMemo, useState } from 'react';
import { convertCase, countText, dedupeLines, generateLorem, keywordFrequency, makeSlugs, textTarget } from '@/lib/toolLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

function formatDuration(totalSeconds: number) {
  if (totalSeconds <= 0) return '0 sec';
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds ? `${minutes} min ${seconds} sec` : `${minutes} min`;
}

export function WordCounter() {
  const [text, setText] = useState('');
  const [pace, setPace] = useState('200');
  const [targetUnit, setTargetUnit] = useState<'words' | 'characters' | 'charactersNoSpaces'>('words');
  const [target, setTarget] = useState('');
  const stats = useMemo(() => countText(text, { wordsPerMinute: Number(pace) }), [text, pace]);
  const keywords = useMemo(() => (text ? keywordFrequency(text, { limit: 5 }) : []), [text]);
  const [progress, targetError] = attempt(() => (target.trim() === '' ? null : textTarget(text, { target, unit: targetUnit })));
  const unitLabel = targetUnit === 'words' ? 'words' : targetUnit === 'characters' ? 'characters' : 'characters without spaces';
  const summary = [
    `Words: ${stats.words}`,
    `Characters: ${stats.characters}`,
    `Characters without spaces: ${stats.charactersNoSpaces}`,
    `Sentences: ${stats.sentences}`,
    `Paragraphs: ${stats.paragraphs}`,
    `Lines: ${stats.lines}`,
    `Unique words: ${stats.uniqueWords}`,
    `Average sentence: ${stats.averageSentenceWords} words`,
    `Reading time: about ${formatDuration(stats.readingSeconds)}`,
    `Speaking time: about ${formatDuration(stats.speakingSeconds)}`,
    ...(progress ? [`Target: ${progress.current} of ${progress.target} ${unitLabel} (${progress.percent}%)`] : []),
    ...(keywords.length ? [`Top keywords: ${keywords.map((k) => `${k.word} (${k.count})`).join(', ')}`] : []),
  ].join('\n');
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="wc-input">Your text</label>
        <textarea id="wc-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste your text here. Counting happens instantly, in your browser." aria-describedby="wc-stats" />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="wc-pace">Reading speed</label>
          <select id="wc-pace" value={pace} onChange={(e) => setPace(e.target.value)}>
            <option value="150">Slow, 150 words per minute</option>
            <option value="200">Average, 200 words per minute</option>
            <option value="250">Fast, 250 words per minute</option>
            <option value="300">Skimming, 300 words per minute</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="wc-target-unit">Target type (optional)</label>
          <select id="wc-target-unit" value={targetUnit} onChange={(e) => setTargetUnit(e.target.value as typeof targetUnit)}>
            <option value="words">Words</option>
            <option value="characters">Characters</option>
            <option value="charactersNoSpaces">Characters without spaces</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="wc-target">Target length</label>
          <input id="wc-target" type="number" min={1} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="e.g. 500" />
        </div>
      </div>
      <ErrorBox message={targetError} />
      {progress && (
        <div className="field">
          <label htmlFor="wc-progress">
            {progress.met
              ? `Target reached: ${progress.current} of ${progress.target} ${unitLabel}${progress.overBy ? `, ${progress.overBy} over` : ''}.`
              : `${progress.current} of ${progress.target} ${unitLabel}, ${progress.remaining} to go (${progress.percent}%).`}
          </label>
          <progress id="wc-progress" value={progress.percent} max={100} />
        </div>
      )}
      <dl className="stat-grid" id="wc-stats" aria-live="polite">
        {[
          ['Words', stats.words], ['Characters', stats.characters], ['Without spaces', stats.charactersNoSpaces],
          ['Sentences', stats.sentences], ['Paragraphs', stats.paragraphs], ['Unique words', stats.uniqueWords],
          ['Reading time', formatDuration(stats.readingSeconds)], ['Speaking time', formatDuration(stats.speakingSeconds)],
        ].map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {text && (
        <p className="muted" aria-live="polite">
          {stats.lines} line{stats.lines === 1 ? '' : 's'}, average sentence {stats.averageSentenceWords} words,
          average word {stats.averageWordLength} letters{stats.longestWord ? `, longest word “${stats.longestWord}”` : ''}.
          {keywords.length ? ` Top keywords: ${keywords.map((k) => `${k.word} (${k.count}, ${k.percent}%)`).join(', ')}.` : ''}
        </p>
      )}
      <Actions copyText={text ? summary : ''} copyLabel="Copy summary" onReset={() => { setText(''); setPace('200'); setTarget(''); setTargetUnit('words'); }} />
    </div>
  );
}

const CASE_MODES: [string, string][] = [
  ['sentence', 'Sentence case'], ['title', 'Title Case'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'],
  ['first', 'Capitalise first letter only'],
  ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'],
  ['constant', 'CONSTANT_CASE'], ['train', 'Train-Case'], ['dot', 'dot.case'], ['path', 'path/case'],
  ['toggle', 'tOGGLE cASE'], ['alternating', 'aLtErNaTiNg'], ['alternating-upper', 'AlTeRnAtInG'],
];

export function CaseConverter() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState('sentence');
  const [trimLines, setTrimLines] = useState(false);
  const [collapseSpaces, setCollapseSpaces] = useState(false);
  const [result, error] = attempt(() => (text ? convertCase(text, mode, { trimLines, collapseSpaces }) : ''));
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
      <label className="check"><input type="checkbox" checked={trimLines} onChange={(e) => setTrimLines(e.target.checked)} /> Trim spaces at the start and end of each line</label>
      <label className="check"><input type="checkbox" checked={collapseSpaces} onChange={(e) => setCollapseSpaces(e.target.checked)} /> Collapse repeated spaces into one</label>
      <p className="muted">camelCase, snake_case and the other joined styles remove spaces and punctuation, and split words like helloWorld apart first.</p>
      <ErrorBox message={error} />
      <OutputArea id="cc-output" label="Result" value={result ?? ''} rows={7} />
      <Actions copyText={result ?? ''} onReset={() => { setText(''); setMode('sentence'); setTrimLines(false); setCollapseSpaces(false); }} />
    </div>
  );
}

export function SlugGenerator() {
  const [text, setText] = useState('');
  const [separator, setSeparator] = useState('-');
  const [lowercase, setLowercase] = useState(true);
  const [removeStopWords, setRemoveStopWords] = useState(false);
  const [dedupe, setDedupe] = useState(false);
  const [numberDuplicates, setNumberDuplicates] = useState(false);
  const [maxLength, setMaxLength] = useState('');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [slugs, error] = attempt(() => makeSlugs(text, {
    separator, lowercase, removeStopWords, dedupe, numberDuplicates,
    maxLength: maxLength.trim() === '' ? 0 : Number(maxLength), prefix, suffix,
  }));
  const result = (slugs ?? []).join('\n');
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="slug-input">Title or heading (one per line for several slugs)</label>
        <textarea id="slug-input" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="My First Blog Post: 10 Easy Tips!" />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="slug-separator">Separator</label>
          <select id="slug-separator" value={separator} onChange={(e) => setSeparator(e.target.value)}>
            <option value="-">Hyphen (my-post)</option>
            <option value="_">Underscore (my_post)</option>
            <option value=".">Dot (my.post)</option>
            <option value="/">Slash (my/post)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="slug-max">Maximum length (optional)</label>
          <input id="slug-max" type="number" min={1} value={maxLength} onChange={(e) => setMaxLength(e.target.value)} placeholder="No limit" />
        </div>
        <div className="field">
          <label htmlFor="slug-prefix">Prefix (optional)</label>
          <input id="slug-prefix" type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="e.g. blog" />
        </div>
        <div className="field">
          <label htmlFor="slug-suffix">Suffix (optional)</label>
          <input id="slug-suffix" type="text" value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="e.g. 2027" />
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={lowercase} onChange={(e) => setLowercase(e.target.checked)} /> Use lowercase letters</label>
      <label className="check"><input type="checkbox" checked={removeStopWords} onChange={(e) => setRemoveStopWords(e.target.checked)} /> Remove small words like “the”, “and” and “of”</label>
      <label className="check"><input type="checkbox" checked={dedupe} onChange={(e) => setDedupe(e.target.checked)} /> Remove duplicate slugs</label>
      <label className="check"><input type="checkbox" checked={numberDuplicates} disabled={dedupe} onChange={(e) => setNumberDuplicates(e.target.checked)} /> Number duplicates instead (my-post, my-post-2, my-post-3)</label>
      <ErrorBox message={error} />
      {slugs && slugs.length > 0 && <p className="muted" aria-live="polite">{slugs.length} slug{slugs.length === 1 ? '' : 's'} ready.</p>}
      <OutputArea id="slug-output" label="URL slug" value={result} rows={5} />
      <Actions copyText={result} onReset={() => {
        setText(''); setSeparator('-'); setLowercase(true); setRemoveStopWords(false);
        setDedupe(false); setNumberDuplicates(false); setMaxLength(''); setPrefix(''); setSuffix('');
      }} />
    </div>
  );
}

export function RemoveDuplicateLines() {
  const [text, setText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [trim, setTrim] = useState(true);
  const [removeEmpty, setRemoveEmpty] = useState(true);
  const [sort, setSort] = useState('none');
  const [keep, setKeep] = useState('first');
  const [result, error] = attempt(() => (text ? dedupeLines(text, { caseSensitive, trim, removeEmpty, sort, keep }) : null));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="dup-input">Your list, one item per line</label>
        <textarea id="dup-input" rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={'apple\nbanana\napple'} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="dup-sort">Sort the clean list</label>
          <select id="dup-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="none">Keep original order</option>
            <option value="asc">A to Z</option>
            <option value="desc">Z to A</option>
            <option value="length-asc">Shortest first</option>
            <option value="length-desc">Longest first</option>
            <option value="reverse">Reverse original order</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="dup-keep">When a line repeats, keep</label>
          <select id="dup-keep" value={keep} onChange={(e) => setKeep(e.target.value)}>
            <option value="first">The first copy</option>
            <option value="last">The last copy</option>
          </select>
        </div>
      </div>
      <label className="check"><input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} /> Treat capital and small letters as different</label>
      <label className="check"><input type="checkbox" checked={trim} onChange={(e) => setTrim(e.target.checked)} /> Trim spaces at the start and end of each line</label>
      <label className="check"><input type="checkbox" checked={removeEmpty} onChange={(e) => setRemoveEmpty(e.target.checked)} /> Remove empty lines</label>
      <ErrorBox message={error} />
      {result && (
        <p className="muted" aria-live="polite">
          Kept {result.kept} line{result.kept === 1 ? '' : 's'}, removed {result.duplicateLines} duplicate{result.duplicateLines === 1 ? '' : 's'}
          {result.emptyRemoved ? ` and ${result.emptyRemoved} empty line${result.emptyRemoved === 1 ? '' : 's'}` : ''}.
        </p>
      )}
      <OutputArea id="dup-output" label="Clean list" value={result?.text ?? ''} rows={9} />
      <Actions copyText={result?.text ?? ''} onReset={() => {
        setText(''); setCaseSensitive(false); setTrim(true); setRemoveEmpty(true); setSort('none'); setKeep('first');
      }} />
    </div>
  );
}

const LOREM_MODES: Record<string, { label: string; countLabel: string; max: number; fallback: string }> = {
  paragraphs: { label: 'Paragraphs', countLabel: 'Paragraphs', max: 20, fallback: '3' },
  sentences: { label: 'Sentences', countLabel: 'Sentences', max: 100, fallback: '5' },
  words: { label: 'Exact word count', countLabel: 'Words', max: 1000, fallback: '50' },
  list: { label: 'Bulleted list', countLabel: 'List items', max: 50, fallback: '5' },
};

export function LoremIpsumGenerator() {
  const [mode, setMode] = useState('paragraphs');
  const [count, setCount] = useState('3');
  const [sentences, setSentences] = useState('4');
  const [startWithLorem, setStartWithLorem] = useState(false);
  const [html, setHtml] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [seedBase] = useState(() => Math.floor(Math.random() * 1000000000));
  const config = LOREM_MODES[mode];
  const [result, error] = attempt(() => generateLorem({
    mode, count, sentencesPerParagraph: sentences, seed: seedBase + nonce * 7919, startWithLorem, html,
  }));
  const wordCount = result ? result.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length : 0;
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field">
          <label htmlFor="lorem-mode">Generate</label>
          <select
            id="lorem-mode"
            value={mode}
            onChange={(e) => { setMode(e.target.value); setCount(LOREM_MODES[e.target.value].fallback); }}
          >
            {Object.entries(LOREM_MODES).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="lorem-count">{config.countLabel}</label>
          <input id="lorem-count" type="number" min={1} max={config.max} value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
        {mode === 'paragraphs' && (
          <div className="field">
            <label htmlFor="lorem-s">Sentences per paragraph</label>
            <input id="lorem-s" type="number" min={1} max={12} value={sentences} onChange={(e) => setSentences(e.target.value)} />
          </div>
        )}
      </div>
      <label className="check"><input type="checkbox" checked={startWithLorem} onChange={(e) => setStartWithLorem(e.target.checked)} /> Start with “Lorem ipsum dolor sit amet…”</label>
      <label className="check"><input type="checkbox" checked={html} onChange={(e) => setHtml(e.target.checked)} /> Wrap in HTML tags (&lt;p&gt;, or &lt;ul&gt; for a list)</label>
      <ErrorBox message={error} />
      <OutputArea id="lorem-output" label="Placeholder text" value={result ?? ''} rows={10} />
      {result && <p className="muted" aria-live="polite">{wordCount} word{wordCount === 1 ? '' : 's'} of placeholder text.</p>}
      <div className="tool-actions">
        <button type="button" className="btn" onClick={() => setNonce((n) => n + 1)}>Generate again</button>
      </div>
      <Actions copyText={result ?? ''} onReset={() => {
        setMode('paragraphs'); setCount('3'); setSentences('4'); setStartWithLorem(false); setHtml(false);
      }} />
    </div>
  );
}

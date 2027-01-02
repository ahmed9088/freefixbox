'use client';
import { useEffect, useState } from 'react';
import {
  aspectFit, aspectRatio, bioIdeas, cgpa, cgpaFromCourses, cgpaTarget, characterStats, cleanSpaces,
  colorPalette, compoundInterest, convertFileSize, csvToJson, dateDifference, decodeJwt, diffLines,
  discount, downloadTime, explainCron, extractContacts, findReplace, gradientCss, htmlEntities,
  jsonToCsv, markdownToHtml, marksNeeded, marksPercentage, marksSubjects, metaTags, numberToWords,
  readingTime, robotsTxt, romanNumeral, sortLines, testRegex, usernames, whatsappLink, whatsappLinks,
  wordFrequency, BIO_LIMITS, FILE_SIZE_UNITS,
} from '@/lib/moreLogic';
import { Actions, CopyButton, ErrorBox, OutputArea, attempt } from './shared';

function TextIn({ id, label, value, onChange, placeholder, rows = 8 }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string; rows?: number;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function NumIn({ id, label, value, onChange, placeholder }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" inputMode="decimal" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
function SelectIn({ id, label, value, onChange, options }: {
  id: string; label: string; value: string; onChange: (v: string) => void; options: [string, string][];
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
      </select>
    </div>
  );
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
}
function Stats({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="stat-grid" aria-live="polite">
      {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

/* ---------------- Text ---------------- */

export function CharacterCounter() {
  const [text, setText] = useState('');
  const [limitMode, setLimitMode] = useState('none');
  const [customLimit, setCustomLimit] = useState('280');
  const s = characterStats(text);
  const limits: Record<string, number> = {
    none: 0, x: 280, instagram: 150, linkedin: 220, meta: 160, sms: 160, title: 60,
    custom: Math.max(0, Math.floor(Number(customLimit) || 0)),
  };
  const limit = limits[limitMode] ?? 0;
  const remaining = limit - s.characters;
  const summary = [
    `Characters: ${s.characters}`, `Without spaces: ${s.charactersNoSpaces}`, `Words: ${s.words}`,
    `Sentences: ${s.sentences}`, `Paragraphs: ${s.paragraphs}`, `Lines: ${s.lines}`,
    ...(limit ? [`Limit: ${s.characters} of ${limit} (${remaining >= 0 ? `${remaining} left` : `${-remaining} over`})`] : []),
    `Size: ${s.bytes} bytes`,
  ].join('\n');
  return (
    <div className="tool">
      <TextIn id="char-input" label="Your text" value={text} onChange={setText} placeholder="Type or paste text to count characters." />
      <div className="field-row">
        <SelectIn id="char-limit-mode" label="Check against a limit" value={limitMode} onChange={setLimitMode} options={[
          ['none', 'No limit'], ['x', 'X post, 280'], ['instagram', 'Instagram bio, 150'],
          ['linkedin', 'LinkedIn headline, 220'], ['meta', 'Meta description, 160'],
          ['sms', 'One SMS, 160'], ['title', 'Page title, 60'], ['custom', 'Custom limit'],
        ]} />
        {limitMode === 'custom' && <NumIn id="char-limit-custom" label="Custom character limit" value={customLimit} onChange={setCustomLimit} />}
      </div>
      {limit > 0 && (
        <div className="field">
          <label htmlFor="char-progress">
            {remaining >= 0 ? `${s.characters} of ${limit} characters, ${remaining} left.` : `${s.characters} of ${limit} characters, ${-remaining} over the limit.`}
          </label>
          <progress id="char-progress" value={Math.min(100, (s.characters / limit) * 100)} max={100} />
        </div>
      )}
      <Stats items={[
        ['Characters', s.characters], ['Without spaces', s.charactersNoSpaces], ['Words', s.words],
        ['Sentences', s.sentences], ['Paragraphs', s.paragraphs], ['Lines', s.lines],
        ['Unique words', s.uniqueWords], ['Bytes (UTF-8)', s.bytes],
      ]} />
      {text && (
        <p className="muted" aria-live="polite">
          {s.letters} letters, {s.digits} digits, average word {s.averageWordLength} characters
          {s.longestWord ? `, longest word “${s.longestWord}”` : ''}.
          {s.graphemes !== s.characters ? ` Emoji and joined letters count as ${s.graphemes} visible characters.` : ''}
        </p>
      )}
      <Actions copyText={text ? summary : ''} copyLabel="Copy counts" onReset={() => { setText(''); setLimitMode('none'); setCustomLimit('280'); }} />
    </div>
  );
}

export function ReadingTimeCalculator() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState('average');
  const [customWpm, setCustomWpm] = useState('200');
  const paces: Record<string, { reading: number; speaking: number }> = {
    slow: { reading: 150, speaking: 110 }, average: { reading: 200, speaking: 130 },
    fast: { reading: 250, speaking: 150 }, skim: { reading: 300, speaking: 160 },
    speech: { reading: 130, speaking: 130 }, presentation: { reading: 110, speaking: 110 },
    custom: { reading: Number(customWpm) || 200, speaking: 130 },
  };
  const pace = paces[mode] ?? paces.average;
  const [r, error] = attempt(() => (text ? readingTime(text, pace.reading, { speakingWpm: pace.speaking }) : null));
  const clock = (seconds: number) => (seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`);
  return (
    <div className="tool">
      <TextIn id="read-input" label="Your text" value={text} onChange={setText} placeholder="Paste an article, essay or script." rows={9} />
      <div className="field-row">
        <SelectIn id="read-mode" label="Pace" value={mode} onChange={setMode} options={[
          ['slow', 'Slow reading, 150 wpm'], ['average', 'Average reading, 200 wpm'],
          ['fast', 'Fast reading, 250 wpm'], ['skim', 'Skimming, 300 wpm'],
          ['speech', 'Speech or voiceover, 130 wpm'], ['presentation', 'Presentation, 110 wpm'],
          ['custom', 'Custom speed'],
        ]} />
        {mode === 'custom' && <NumIn id="read-wpm" label="Reading speed (words per minute)" value={customWpm} onChange={setCustomWpm} />}
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[
            ['Words', r.words], ['Reading time', clock(r.seconds)],
            ['Speaking time', clock(r.speakingSeconds)], ['Sentences', r.sentences],
          ]} />
          <p className="muted" aria-live="polite">
            At {r.wordsPerMinute} words per minute. Most readers land between {r.fastMinutes} and {r.slowMinutes} minutes
            for these {r.paragraphs} paragraph{r.paragraphs === 1 ? '' : 's'}.
          </p>
        </>
      )}
      <Actions copyText={r ? `${r.words} words, about ${r.minutes} minutes to read and ${r.speakingMinutes} minutes to say aloud.` : ''} onReset={() => { setText(''); setMode('average'); setCustomWpm('200'); }} />
    </div>
  );
}

export function SortLines() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState('az');
  const [dedupe, setDedupe] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [shuffleNonce, setShuffleNonce] = useState(0);
  const [r, error] = attempt(() => (text ? sortLines(text, mode, { dedupe, caseSensitive }) : null));
  void shuffleNonce;
  return (
    <div className="tool">
      <TextIn id="sort-input" label="Your list, one item per line" value={text} onChange={setText} placeholder={'banana\napple\ncherry'} />
      <SelectIn id="sort-mode" label="Sort by" value={mode} onChange={setMode} options={[
        ['az', 'A to Z'], ['za', 'Z to A'],
        ['numeric', 'Numbers, smallest first'], ['numeric-desc', 'Numbers, largest first'],
        ['length-asc', 'Shortest first'], ['length-desc', 'Longest first'],
        ['date-asc', 'Dates, oldest first'], ['date-desc', 'Dates, newest first'],
        ['last-word', 'Last word (surname order)'],
        ['reverse', 'Reverse the list'], ['shuffle', 'Shuffle randomly'],
      ]} />
      <Check label="Remove duplicate lines" checked={dedupe} onChange={setDedupe} />
      <Check label="Treat capital and small letters as different" checked={caseSensitive} onChange={setCaseSensitive} />
      {mode === 'shuffle' && text && (
        <div className="tool-actions">
          <button type="button" className="btn btn-ghost" aria-label="Shuffle the list again" onClick={() => setShuffleNonce((n) => n + 1)}>Shuffle again</button>
        </div>
      )}
      <ErrorBox message={error} />
      {r && (
        <p className="muted" aria-live="polite">
          {r.count} line{r.count === 1 ? '' : 's'} sorted
          {r.duplicatesRemoved ? `, ${r.duplicatesRemoved} duplicate${r.duplicatesRemoved === 1 ? '' : 's'} removed` : ''}.
        </p>
      )}
      <OutputArea id="sort-output" label="Sorted list" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={() => { setText(''); setMode('az'); setDedupe(false); setCaseSensitive(false); }} />
    </div>
  );
}

export function RemoveExtraSpaces() {
  const [text, setText] = useState('');
  const [blankLines, setBlankLines] = useState(true);
  const [r, error] = attempt(() => (text ? cleanSpaces(text, { blankLines }) : null));
  return (
    <div className="tool">
      <TextIn id="space-input" label="Your text" value={text} onChange={setText} placeholder="Paste text with  extra   spaces and tabs." />
      <label className="check"><input type="checkbox" checked={blankLines} onChange={(e) => setBlankLines(e.target.checked)} /> Also collapse three or more blank lines</label>
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">Removed {r.removed} extra character{r.removed === 1 ? '' : 's'}.</p>}
      <OutputArea id="space-output" label="Clean text" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={() => { setText(''); setBlankLines(true); }} />
    </div>
  );
}

export function FindAndReplace() {
  const [text, setText] = useState(''); const [find, setFind] = useState(''); const [replace, setReplace] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false); const [regex, setRegex] = useState(false);
  const [wholeWord, setWholeWord] = useState(false); const [firstOnly, setFirstOnly] = useState(false);
  const [r, error] = attempt(() => (text && find ? findReplace(text, find, replace, { caseSensitive, regex, wholeWord, firstOnly }) : null));
  return (
    <div className="tool">
      <TextIn id="fr-input" label="Your text" value={text} onChange={setText} placeholder="Paste the text you want to change." />
      <div className="field-row">
        <div className="field"><label htmlFor="fr-find">Find</label><input id="fr-find" type="text" value={find} onChange={(e) => setFind(e.target.value)} /></div>
        <div className="field"><label htmlFor="fr-replace">Replace with (leave empty to delete)</label><input id="fr-replace" type="text" value={replace} onChange={(e) => setReplace(e.target.value)} /></div>
      </div>
      <Check label="Match capital and small letters exactly" checked={caseSensitive} onChange={setCaseSensitive} />
      <Check label="Whole words only (cat does not match scatter)" checked={wholeWord} onChange={setWholeWord} />
      <Check label="Replace the first match only" checked={firstOnly} onChange={setFirstOnly} />
      <Check label="Treat Find as a regular expression ($1 works in Replace)" checked={regex} onChange={setRegex} />
      <ErrorBox message={error} />
      {r && (
        <p className="muted" aria-live="polite">
          {r.totalMatches === 0
            ? 'No matches found, so the text is unchanged.'
            : `Replaced ${r.matches} of ${r.totalMatches} match${r.totalMatches === 1 ? '' : 'es'}.`}
        </p>
      )}
      <OutputArea id="fr-output" label="Result" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={() => { setText(''); setFind(''); setReplace(''); setCaseSensitive(false); setRegex(false); setWholeWord(false); setFirstOnly(false); }} />
    </div>
  );
}

export function ExtractEmailsUrls() {
  const [text, setText] = useState('');
  const [kind, setKind] = useState('all');
  const [format, setFormat] = useState('lines');
  const [sort, setSort] = useState(false);
  const [r, error] = attempt(() => (text ? extractContacts(text, { sort }) : null));
  const groups: [string, string, string[]][] = r ? [
    ['emails', 'Emails', r.emails], ['urls', 'Links', r.urls], ['phones', 'Phone numbers', r.phones],
    ['hashtags', 'Hashtags', r.hashtags], ['mentions', 'Mentions', r.mentions], ['domains', 'Domains', r.domains],
  ] : [];
  const chosen = groups.filter(([key]) => kind === 'all' ? key !== 'domains' : key === kind);
  const flat = chosen.flatMap(([, , items]) => items);
  const output = !r ? '' : format === 'comma' ? flat.join(', ')
    : format === 'grouped'
      ? chosen.filter(([, , items]) => items.length).map(([, label, items]) => `${label}:\n${items.join('\n')}`).join('\n\n')
      : flat.join('\n');
  return (
    <div className="tool">
      <TextIn id="extract-input" label="Text containing emails, links or numbers" value={text} onChange={setText} placeholder="Paste a page, document or list. Duplicates are removed." rows={9} />
      <div className="field-row">
        <SelectIn id="extract-kind" label="Extract" value={kind} onChange={setKind} options={[
          ['all', 'Everything found'], ['emails', 'Email addresses only'], ['urls', 'Links only'],
          ['phones', 'Phone numbers only'], ['hashtags', 'Hashtags only'], ['mentions', 'Mentions only'],
          ['domains', 'Domains only'],
        ]} />
        <SelectIn id="extract-format" label="Output format" value={format} onChange={setFormat} options={[
          ['lines', 'One per line'], ['comma', 'Comma separated'], ['grouped', 'Grouped with headings'],
        ]} />
      </div>
      <Check label="Sort results A to Z" checked={sort} onChange={setSort} />
      <ErrorBox message={error} />
      {r && (
        <p className="muted" aria-live="polite">
          Found {r.emails.length} email{r.emails.length === 1 ? '' : 's'}, {r.urls.length} link{r.urls.length === 1 ? '' : 's'},
          {' '}{r.phones.length} phone number{r.phones.length === 1 ? '' : 's'}, {r.hashtags.length} hashtag{r.hashtags.length === 1 ? '' : 's'}
          {' '}and {r.mentions.length} mention{r.mentions.length === 1 ? '' : 's'}.
        </p>
      )}
      <OutputArea id="extract-output" label="Extracted results" value={output} />
      <Actions copyText={output} onReset={() => { setText(''); setKind('all'); setFormat('lines'); setSort(false); }} />
    </div>
  );
}

export function WordFrequency() {
  const [text, setText] = useState('');
  const [limit, setLimit] = useState('30');
  const [r, error] = attempt(() => (text ? wordFrequency(text, Number(limit)) : null));
  const output = r ? r.top.map((w) => `${w.word}: ${w.count} (${w.percent}%)`).join('\n') : '';
  return (
    <div className="tool">
      <TextIn id="freq-input" label="Your text" value={text} onChange={setText} placeholder="Paste an essay, article or page copy." rows={9} />
      <SelectIn id="freq-limit" label="Show" value={limit} onChange={setLimit} options={[
        ['10', 'Top 10 words'], ['30', 'Top 30 words'], ['50', 'Top 50 words'], ['100', 'Top 100 words'],
      ]} />
      <ErrorBox message={error} />
      {r && <Stats items={[['Total words', r.total], ['Unique words', r.unique]]} />}
      <OutputArea id="freq-output" label="Most used words" value={output} rows={10} />
      <Actions copyText={output} onReset={() => { setText(''); setLimit('30'); }} />
    </div>
  );
}

export function TextDiffChecker() {
  const [a, setA] = useState(''); const [b, setB] = useState('');
  const [view, setView] = useState('unified');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [ignoreWhitespace, setIgnoreWhitespace] = useState(false);
  const [r, error] = attempt(() => (a || b ? diffLines(a, b, { ignoreCase, ignoreWhitespace }) : null));
  const visible = r ? r.rows.filter((row) => view !== 'changes' || row.type !== 'same') : [];
  const output = visible.map((row) => `${row.type === 'added' ? '+ ' : row.type === 'removed' ? '- ' : '  '}${row.text}`).join('\n');
  return (
    <div className="tool">
      <div className="field-row">
        <TextIn id="diff-a" label="Original text" value={a} onChange={setA} placeholder="First version, one line at a time." />
        <TextIn id="diff-b" label="Changed text" value={b} onChange={setB} placeholder="Second version." />
      </div>
      <div className="field-row">
        <SelectIn id="diff-view" label="Show" value={view} onChange={setView} options={[
          ['unified', 'All lines with + and -'], ['changes', 'Changed lines only'],
        ]} />
        <div className="field">
          <span><strong>Swap sides</strong></span>
          <div className="tool-actions">
            <button type="button" className="btn btn-ghost" aria-label="Swap original and changed text" onClick={() => { setA(b); setB(a); }}>Swap</button>
          </div>
        </div>
      </div>
      <Check label="Ignore capital and small letter differences" checked={ignoreCase} onChange={setIgnoreCase} />
      <Check label="Ignore extra spaces and indentation" checked={ignoreWhitespace} onChange={setIgnoreWhitespace} />
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Added lines', r.added], ['Removed lines', r.removed], ['Unchanged', r.same], ['Similarity', `${r.similarity}%`]]} />
          {r.identical && <p className="muted" aria-live="polite">Both texts match{ignoreCase || ignoreWhitespace ? ' with the ignore options on' : ''}.</p>}
        </>
      )}
      <OutputArea id="diff-output" label="Differences (+ added, - removed)" value={output} rows={10} />
      <Actions copyText={output} onReset={() => { setA(''); setB(''); setView('unified'); setIgnoreCase(false); setIgnoreWhitespace(false); }} />
    </div>
  );
}

export function RomanNumerals() {
  const [value, setValue] = useState('2026'); const [direction, setDirection] = useState('to-roman');
  const [r, error] = attempt(() => (value ? romanNumeral(value, direction) : ''));
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="roman-input">{direction === 'to-roman' ? 'Number (1 to 3,999)' : 'Roman numeral'}</label>
          <input id="roman-input" type="text" value={value} onChange={(e) => setValue(e.target.value)} /></div>
        <div className="field"><label htmlFor="roman-direction">Convert</label>
          <select id="roman-direction" value={direction} onChange={(e) => setDirection(e.target.value)}>
            <option value="to-roman">Number to Roman</option><option value="to-number">Roman to number</option>
          </select></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="roman-output" label="Result" value={r ?? ''} rows={2} />
      <Actions copyText={r ?? ''} onReset={() => { setValue(''); setDirection('to-roman'); }} />
    </div>
  );
}

export function NumberToWords() {
  const [value, setValue] = useState('125000');
  const [r, error] = attempt(() => (value ? numberToWords(value) : ''));
  return (
    <div className="tool">
      <NumIn id="words-input" label="Whole number" value={value} onChange={setValue} placeholder="For example 125000" />
      <ErrorBox message={error} />
      <OutputArea id="words-output" label="In words" value={r ?? ''} rows={3} />
      <Actions copyText={r ?? ''} onReset={() => setValue('')} />
    </div>
  );
}

/* ---------------- Developer ---------------- */

export function CsvToJson() {
  const [text, setText] = useState('');
  const [delimiter, setDelimiter] = useState('auto');
  const [header, setHeader] = useState(true);
  const [inferTypes, setInferTypes] = useState(false);
  const [pretty, setPretty] = useState(true);
  const [r, error] = attempt(() => (text ? csvToJson(text, { delimiter, header, inferTypes, pretty }) : ''));
  return (
    <div className="tool">
      <TextIn id="csv-json-input" label={header ? 'CSV with a header row' : 'CSV rows'} value={text} onChange={setText} placeholder={'name,marks\nAli,90\nSara,85'} rows={9} />
      <SelectIn id="csv-json-delimiter" label="Separator" value={delimiter} onChange={setDelimiter} options={[
        ['auto', 'Detect automatically'], ['comma', 'Comma ,'], ['semicolon', 'Semicolon ;'],
        ['tab', 'Tab (spreadsheet paste)'], ['pipe', 'Pipe |'],
      ]} />
      <Check label="First row is the header" checked={header} onChange={setHeader} />
      <Check label="Convert numbers and true/false to real JSON values" checked={inferTypes} onChange={setInferTypes} />
      <Check label="Pretty print with indentation" checked={pretty} onChange={setPretty} />
      <ErrorBox message={error} />
      <OutputArea id="csv-json-output" label="JSON" value={r ?? ''} rows={9} />
      <Actions copyText={r ?? ''} onReset={() => { setText(''); setDelimiter('auto'); setHeader(true); setInferTypes(false); setPretty(true); }} />
    </div>
  );
}

export function JsonToCsv() {
  const [text, setText] = useState('');
  const [delimiter, setDelimiter] = useState('comma');
  const [flatten, setFlatten] = useState(false);
  const [r, error] = attempt(() => (text ? jsonToCsv(text, { delimiter, flatten }) : ''));
  return (
    <div className="tool">
      <TextIn id="json-csv-input" label="JSON array of objects" value={text} onChange={setText} placeholder={'[{"name":"Ali","marks":90}]'} rows={9} />
      <SelectIn id="json-csv-delimiter" label="Separator" value={delimiter} onChange={setDelimiter} options={[
        ['comma', 'Comma , (standard CSV)'], ['semicolon', 'Semicolon ; (Excel in some regions)'],
        ['tab', 'Tab (paste into a spreadsheet)'], ['pipe', 'Pipe |'],
      ]} />
      <Check label="Flatten nested objects into columns like address.city" checked={flatten} onChange={setFlatten} />
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">{r.split('\n').length - 1} row{r.split('\n').length === 2 ? '' : 's'} converted. Copy and save as a .csv file, or paste straight into a spreadsheet. Text that a spreadsheet would run as a formula is marked as plain text for safety.</p>}
      <OutputArea id="json-csv-output" label="CSV" value={r ?? ''} rows={9} />
      <Actions copyText={r ?? ''} onReset={() => { setText(''); setDelimiter('comma'); setFlatten(false); }} />
    </div>
  );
}

export function HashGenerator() {
  const [text, setText] = useState('');
  const [hashes, setHashes] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!text) { setHashes(''); setError(''); return; }
      try {
        const bytes = new TextEncoder().encode(text);
        const lines: string[] = [];
        for (const algo of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) {
          const digest = await crypto.subtle.digest(algo, bytes);
          lines.push(`${algo}: ${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`);
        }
        if (!cancelled) { setHashes(lines.join('\n')); setError(''); }
      } catch { if (!cancelled) setError('Hashing is not available in this browser context.'); }
    })();
    return () => { cancelled = true; };
  }, [text]);
  return (
    <div className="tool">
      <TextIn id="hash-input" label="Text to hash" value={text} onChange={setText} placeholder="Type or paste text. Hashing happens on your device." rows={5} />
      <ErrorBox message={error} />
      <OutputArea id="hash-output" label="Hashes" value={hashes} rows={6} />
      <Actions copyText={hashes} onReset={() => setText('')} />
    </div>
  );
}

export function JwtDecoder() {
  const [token, setToken] = useState('');
  const [r, error] = attempt(() => (token ? decodeJwt(token) : null));
  const output = r ? `Header:\n${JSON.stringify(r.header, null, 2)}\n\nPayload:\n${JSON.stringify(r.payload, null, 2)}${r.notes.length ? `\n\n${r.notes.join('\n')}` : ''}` : '';
  return (
    <div className="tool">
      <TextIn id="jwt-input" label="JWT token" value={token} onChange={setToken} placeholder="eyJhbGciOi..." rows={5} />
      <p className="muted">Decoding happens in your browser and the token is never sent anywhere. Decoding is not signature verification, so never trust a token just because it decodes.</p>
      <ErrorBox message={error} />
      <OutputArea id="jwt-output" label="Decoded header and payload" value={output} rows={12} />
      <Actions copyText={output} onReset={() => setToken('')} />
    </div>
  );
}

const REGEX_PRESETS: Record<string, [string, string]> = {
  custom: ['', 'gi'],
  email: ['[\\w.+-]+@[\\w-]+\\.[\\w.]+', 'gi'],
  url: ['https?://[^\\s<>"\')\\]]+', 'gi'],
  phone: ['\\+?\\d[\\d\\s()-]{6,}\\d', 'g'],
  date: ['\\b\\d{4}-\\d{2}-\\d{2}\\b', 'g'],
  hex: ['#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b', 'gi'],
  hashtag: ['#[\\p{L}\\p{N}_]+', 'giu'],
};

export function RegexTester() {
  const [preset, setPreset] = useState('email');
  const [pattern, setPattern] = useState(REGEX_PRESETS.email[0]);
  const [flags, setFlags] = useState(REGEX_PRESETS.email[1]);
  const [text, setText] = useState('');
  const [replaceWith, setReplaceWith] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [r, error] = attempt(() => (pattern && text
    ? testRegex(pattern, flags, text, { replaceWith: showReplace ? replaceWith : null }) : null));
  const output = r ? r.matches.map((m) => {
    const named = Object.entries(m.namedGroups).filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}=${v}`).join(', ');
    const groups = m.groups.length ? `, groups: ${m.groups.map((g) => g ?? '').join(', ')}` : '';
    return `${m.match}  (at ${m.index} to ${m.end}${groups}${named ? `, named: ${named}` : ''})`;
  }).join('\n') : '';
  return (
    <div className="tool">
      <SelectIn id="regex-preset" label="Start from a preset" value={preset} onChange={(value) => {
        setPreset(value);
        if (value !== 'custom') { setPattern(REGEX_PRESETS[value][0]); setFlags(REGEX_PRESETS[value][1]); }
      }} options={[
        ['email', 'Email addresses'], ['url', 'Links'], ['phone', 'Phone numbers'],
        ['date', 'Dates, YYYY-MM-DD'], ['hex', 'Hex colours'], ['hashtag', 'Hashtags'],
        ['custom', 'My own pattern'],
      ]} />
      <div className="field-row">
        <div className="field"><label htmlFor="regex-pattern">Pattern</label><input id="regex-pattern" type="text" value={pattern} onChange={(e) => { setPattern(e.target.value); setPreset('custom'); }} /></div>
        <div className="field"><label htmlFor="regex-flags">Flags (g, i, m, s, u, y, d, v)</label><input id="regex-flags" type="text" value={flags} onChange={(e) => setFlags(e.target.value)} /></div>
      </div>
      <TextIn id="regex-text" label="Test text" value={text} onChange={setText} placeholder="Paste text to search." />
      <Check label="Also preview a replacement ($1, $& work)" checked={showReplace} onChange={setShowReplace} />
      {showReplace && (
        <div className="field">
          <label htmlFor="regex-replace">Replace each match with</label>
          <input id="regex-replace" type="text" value={replaceWith} onChange={(e) => setReplaceWith(e.target.value)} placeholder="[$&]" />
        </div>
      )}
      <ErrorBox message={error} />
      {r && (
        <p className="muted" aria-live="polite">
          {r.count} match{r.count === 1 ? '' : 'es'} found{r.truncated ? ', showing the first 500' : ''} with flags {r.flags}.
        </p>
      )}
      <OutputArea id="regex-output" label="Matches" value={output} rows={8} />
      {showReplace && <OutputArea id="regex-replaced" label="Text after replacement" value={r?.replaced ?? ''} rows={6} />}
      <Actions copyText={showReplace ? (r?.replaced ?? '') : output} copyLabel={showReplace ? 'Copy replaced text' : 'Copy matches'} onReset={() => { setPreset('custom'); setPattern(''); setFlags('g'); setText(''); setReplaceWith(''); setShowReplace(false); }} />
    </div>
  );
}

export function HtmlEntityEncoder() {
  const [text, setText] = useState(''); const [direction, setDirection] = useState('encode');
  const [r, error] = attempt(() => (text ? htmlEntities(text, direction) : ''));
  return (
    <div className="tool">
      <TextIn id="entity-input" label="Your text or HTML" value={text} onChange={setText} placeholder={'<p>Tom & "Jerry"</p>'} rows={6} />
      <div className="field"><label htmlFor="entity-direction">Action</label>
        <select id="entity-direction" value={direction} onChange={(e) => setDirection(e.target.value)}>
          <option value="encode">Encode to entities</option><option value="decode">Decode entities</option>
        </select></div>
      <ErrorBox message={error} />
      <OutputArea id="entity-output" label="Result" value={r ?? ''} rows={6} />
      <Actions copyText={r ?? ''} onReset={() => { setText(''); setDirection('encode'); }} />
    </div>
  );
}

export function MarkdownPreview() {
  const [text, setText] = useState('# Hello\n\nWrite **Markdown** and see the preview.\n\n- First point\n- Second point');
  const [view, setView] = useState('both');
  const [headingIds, setHeadingIds] = useState(false);
  const [html, error] = attempt(() => (text ? markdownToHtml(text, { headingIds }) : ''));
  const [previewHtml] = attempt(() => (text ? markdownToHtml(text, { headingIds, blockRemoteImages: true }) : ''));
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  return (
    <div className="tool">
      <TextIn id="md-input" label="Markdown" value={text} onChange={setText} placeholder="# Heading" rows={9} />
      <p className="muted">
        Supports headings, bold, italic, strikethrough, links, images, lists, task lists, tables,
        quotes and code blocks. Raw HTML is shown as text, never run, and remote images are not
        loaded in the preview, so previewing makes no third-party request. {words} word{words === 1 ? '' : 's'}.
      </p>
      <SelectIn id="md-view" label="Show" value={view} onChange={setView} options={[
        ['both', 'Preview and HTML'], ['preview', 'Preview only'], ['html', 'HTML only'],
      ]} />
      <Check label="Add id anchors to headings (for table of contents links)" checked={headingIds} onChange={setHeadingIds} />
      <ErrorBox message={error} />
      {view !== 'html' && (
        <div className="field">
          <span id="md-preview-label"><strong>Preview</strong></span>
          {/* markdownToHtml escapes all input first; no raw HTML from the user can run. */}
          <div className="panel" role="region" aria-labelledby="md-preview-label" dangerouslySetInnerHTML={{ __html: previewHtml || '' }} />
        </div>
      )}
      {view !== 'preview' && <OutputArea id="md-output" label="HTML output" value={html ?? ''} rows={8} />}
      <Actions copyText={html ?? ''} copyLabel="Copy HTML" onReset={() => { setText(''); setView('both'); setHeadingIds(false); }} />
    </div>
  );
}

export function CronExplainer() {
  const [expression, setExpression] = useState('30 9 * * 1-5');
  const [r, error] = attempt(() => (expression ? explainCron(expression) : null));
  const output = r ? `${r.summary}\n\nNext runs:\n${r.next.map((d) => new Date(d).toLocaleString()).join('\n')}` : '';
  return (
    <div className="tool">
      <div className="field"><label htmlFor="cron-input">Cron expression (minute hour day month weekday)</label>
        <input id="cron-input" type="text" value={expression} onChange={(e) => setExpression(e.target.value)} placeholder="30 9 * * 1-5" /></div>
      <ErrorBox message={error} />
      <OutputArea id="cron-output" label="What it means and next runs" value={output} rows={9} />
      <Actions copyText={output} onReset={() => setExpression('')} />
    </div>
  );
}

export function MetaTagGenerator() {
  const [title, setTitle] = useState(''); const [description, setDescription] = useState('');
  const [url, setUrl] = useState(''); const [image, setImage] = useState('');
  const [r, error] = attempt(() => (title || description ? metaTags({ title, description, url, image }) : ''));
  return (
    <div className="tool">
      <div className="field"><label htmlFor="meta-title">Page title</label><input id="meta-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <TextIn id="meta-description" label="Page description" value={description} onChange={setDescription} placeholder="One or two plain sentences about the page." rows={3} />
      <div className="field-row">
        <div className="field"><label htmlFor="meta-url">Page URL (optional)</label><input id="meta-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/page" /></div>
        <div className="field"><label htmlFor="meta-image">Share image URL (optional)</label><input id="meta-image" type="url" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://example.com/og.png" /></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="meta-output" label="Meta tags to paste in your head" value={r ?? ''} rows={12} />
      <Actions copyText={r ?? ''} onReset={() => { setTitle(''); setDescription(''); setUrl(''); setImage(''); }} />
    </div>
  );
}

export function RobotsTxtGenerator() {
  const [mode, setMode] = useState('standard');
  const [sitemap, setSitemap] = useState('');
  const [disallow, setDisallow] = useState('/admin/\n/search/');
  const [allow, setAllow] = useState('');
  const [userAgent, setUserAgent] = useState('*');
  const [crawlDelay, setCrawlDelay] = useState('');
  const presets: Record<string, { disallow: string; blockAll?: boolean }> = {
    standard: { disallow: '/admin/\n/search/' },
    wordpress: { disallow: '/wp-admin/\n/wp-includes/\n/?s=\n/search/' },
    shop: { disallow: '/cart/\n/checkout/\n/account/\n/search/' },
    open: { disallow: '' },
    staging: { disallow: '/', blockAll: true },
    custom: { disallow },
  };
  const preset = presets[mode] ?? presets.standard;
  const [output, error] = attempt(() => robotsTxt({
    sitemap, disallow: preset.disallow, allow, userAgent, crawlDelay, blockAll: Boolean(preset.blockAll),
  }));
  return (
    <div className="tool">
      <SelectIn id="robots-mode" label="Preset" value={mode} onChange={setMode} options={[
        ['standard', 'Standard site, block admin and search'],
        ['wordpress', 'WordPress site'],
        ['shop', 'Online shop, block cart and checkout'],
        ['open', 'Allow everything'],
        ['staging', 'Block everything (staging or private site)'],
        ['custom', 'My own paths'],
      ]} />
      {mode === 'staging' && <p className="muted">This tells every crawler to stay out. Do not put it on a live site you want on Google.</p>}
      <div className="field-row">
        <div className="field"><label htmlFor="robots-agent">Applies to (user-agent)</label>
          <input id="robots-agent" type="text" value={userAgent} onChange={(e) => setUserAgent(e.target.value)} placeholder="* for all crawlers" /></div>
        <NumIn id="robots-delay" label="Crawl delay in seconds (optional)" value={crawlDelay} onChange={setCrawlDelay} placeholder="10" />
      </div>
      {mode === 'custom' && (
        <TextIn id="robots-disallow" label="Paths to block, one per line" value={disallow} onChange={setDisallow} placeholder={'/admin/\n/private/'} rows={4} />
      )}
      <TextIn id="robots-allow" label="Paths to always allow, one per line (optional)" value={allow} onChange={setAllow} placeholder={'/public/'} rows={2} />
      <div className="field"><label htmlFor="robots-sitemap">Sitemap URL (optional, one per line)</label>
        <input id="robots-sitemap" type="url" value={sitemap} onChange={(e) => setSitemap(e.target.value)} placeholder="https://example.com/sitemap.xml" /></div>
      <ErrorBox message={error} />
      <OutputArea id="robots-output" label="robots.txt, save it at the root of your site" value={output ?? ''} rows={8} />
      <Actions copyText={output ?? ''} copyLabel="Copy robots.txt" onReset={() => { setMode('standard'); setSitemap(''); setDisallow('/admin/\n/search/'); setAllow(''); setUserAgent('*'); setCrawlDelay(''); }} />
    </div>
  );
}

export function DiscountCalculator() {
  const [price, setPrice] = useState(''); const [percent, setPercent] = useState('');
  const [r, error] = attempt(() => (price && percent ? discount(price, percent) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <NumIn id="discount-price" label="Original price" value={price} onChange={setPrice} placeholder="5000" />
        <NumIn id="discount-percent" label="Discount percent" value={percent} onChange={setPercent} placeholder="20" />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['You save', r.saving], ['Final price', r.final]]} />}
      <Actions copyText={r ? `Final price ${r.final}, saving ${r.saving}.` : ''} onReset={() => { setPrice(''); setPercent(''); }} />
    </div>
  );
}

export function CompoundInterestCalculator() {
  const [principal, setPrincipal] = useState(''); const [rate, setRate] = useState('');
  const [years, setYears] = useState(''); const [deposit, setDeposit] = useState('0');
  const [r, error] = attempt(() => (principal && rate && years ? compoundInterest(principal, rate, years, 12, deposit || 0) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <NumIn id="ci-principal" label="Starting amount" value={principal} onChange={setPrincipal} placeholder="100000" />
        <NumIn id="ci-rate" label="Yearly interest rate percent" value={rate} onChange={setRate} placeholder="12" />
        <NumIn id="ci-years" label="Years" value={years} onChange={setYears} placeholder="5" />
        <NumIn id="ci-deposit" label="Monthly deposit (optional)" value={deposit} onChange={setDeposit} placeholder="0" />
      </div>
      <p className="muted">Interest compounds monthly. This is an estimate, not financial advice.</p>
      <ErrorBox message={error} />
      {r && <Stats items={[['Final amount', r.final], ['You put in', r.contributed], ['Interest earned', r.interest]]} />}
      <Actions copyText={r ? `Final amount ${r.final} (put in ${r.contributed}, interest ${r.interest}).` : ''} onReset={() => { setPrincipal(''); setRate(''); setYears(''); setDeposit('0'); }} />
    </div>
  );
}

export function MarksPercentageCalculator() {
  const [mode, setMode] = useState('single');
  const [obtained, setObtained] = useState(''); const [total, setTotal] = useState('');
  const [subjectsText, setSubjectsText] = useState('');
  const [targetPercent, setTargetPercent] = useState('80');
  const [remainingTotal, setRemainingTotal] = useState('');
  const [single, singleError] = attempt(() => (mode === 'single' && obtained && total ? marksPercentage(obtained, total) : null));
  const [subjects, subjectsError] = attempt(() => (mode === 'subjects' && subjectsText ? marksSubjects(subjectsText) : null));
  const [needed, neededError] = attempt(() => (mode === 'target' && total && targetPercent
    ? marksNeeded({ total, targetPercent, obtainedSoFar: obtained || 0, remainingTotal }) : null));
  const subjectsOutput = subjects
    ? [...subjects.subjects.map((s) => `${s.name}: ${s.obtained}/${s.total} = ${s.percent}% (${s.grade})`),
      `Total: ${subjects.obtained}/${subjects.total} = ${subjects.percent}% (${subjects.grade})`].join('\n')
    : '';
  const copyText = single ? `${obtained} of ${total} is ${single.percent}% (${single.grade}).`
    : subjects ? subjectsOutput
      : needed ? `For ${needed.targetPercent}% of ${needed.total} you need ${needed.neededTotal} marks in total, ${needed.stillNeeded} more.`
        : '';
  return (
    <div className="tool">
      <SelectIn id="marks-mode" label="Calculate" value={mode} onChange={setMode} options={[
        ['single', 'One result'], ['subjects', 'Subject by subject'], ['target', 'Marks needed for a target'],
      ]} />
      {mode === 'subjects' ? (
        <TextIn id="marks-subjects" label="Subjects, one per line" value={subjectsText} onChange={setSubjectsText}
          placeholder={'Math 80/100\nEnglish 72/100\nPhysics 65/75'} rows={7} />
      ) : (
        <div className="field-row">
          <NumIn id="marks-obtained" label={mode === 'target' ? 'Marks obtained so far' : 'Marks obtained'} value={obtained} onChange={setObtained} placeholder="450" />
          <NumIn id="marks-total" label="Total marks" value={total} onChange={setTotal} placeholder="550" />
          {mode === 'target' && <NumIn id="marks-target" label="Target percentage" value={targetPercent} onChange={setTargetPercent} placeholder="80" />}
          {mode === 'target' && <NumIn id="marks-remaining" label="Marks in remaining paper (optional)" value={remainingTotal} onChange={setRemainingTotal} placeholder="150" />}
        </div>
      )}
      <ErrorBox message={singleError || subjectsError || neededError} />
      {single && <Stats items={[['Percentage', `${single.percent}%`], ['Grade band', single.grade], ['Marks lost', single.lost]]} />}
      {subjects && (
        <>
          <Stats items={[
            ['Overall', `${subjects.percent}%`], ['Grade band', subjects.grade],
            ['Total', `${subjects.obtained} / ${subjects.total}`],
            ['Best subject', `${subjects.best.name} ${subjects.best.percent}%`],
            ['Weakest subject', `${subjects.weakest.name} ${subjects.weakest.percent}%`],
          ]} />
          <OutputArea id="marks-subjects-output" label="Subject breakdown" value={subjectsOutput} rows={7} />
        </>
      )}
      {needed && (
        <>
          <Stats items={[
            ['Marks needed in total', needed.neededTotal], ['Still to get', needed.stillNeeded],
            ...(needed.remainingTotal !== undefined
              ? [['Needed in remaining paper', `${needed.percentOfRemaining}%`] as [string, string]] : []),
          ]} />
          <p className="muted" aria-live="polite">
            {needed.alreadyMet
              ? `You already have enough for ${needed.targetPercent}%.`
              : needed.possible === false
                ? `That target is out of reach now. Even full marks in the remaining paper will not reach ${needed.targetPercent}%.`
                : `Score ${needed.stillNeeded} more marks to reach ${needed.targetPercent}%.`}
          </p>
        </>
      )}
      <p className="muted">Grade bands are a common guide only. Your board or university scale is the one that counts.</p>
      <Actions copyText={copyText} onReset={() => { setMode('single'); setObtained(''); setTotal(''); setSubjectsText(''); setTargetPercent('80'); setRemainingTotal(''); }} />
    </div>
  );
}

export function CgpaCalculator() {
  const [mode, setMode] = useState('semesters');
  const [rows, setRows] = useState([{ gpa: '', credits: '' }, { gpa: '', credits: '' }, { gpa: '', credits: '' }, { gpa: '', credits: '' }]);
  const [courses, setCourses] = useState([{ grade: '', credits: '' }, { grade: '', credits: '' }, { grade: '', credits: '' }]);
  const [currentCgpa, setCurrentCgpa] = useState(''); const [completed, setCompleted] = useState('');
  const [remaining, setRemaining] = useState(''); const [targetCgpa, setTargetCgpa] = useState('3.5');
  const [semesterResult, semesterError] = attempt(() => (mode === 'semesters' && rows.some((row) => row.gpa || row.credits) ? cgpa(rows) : null));
  const [courseResult, courseError] = attempt(() => (mode === 'courses' && courses.some((row) => row.grade || row.credits) ? cgpaFromCourses(courses) : null));
  const [plan, planError] = attempt(() => (mode === 'target' && currentCgpa && completed && remaining && targetCgpa
    ? cgpaTarget({ currentCgpa, completedCredits: completed, remainingCredits: remaining, targetCgpa }) : null));
  const updateRow = (i: number, key: 'gpa' | 'credits', value: string) =>
    setRows((prev) => prev.map((row, index) => (index === i ? { ...row, [key]: value } : row)));
  const updateCourse = (i: number, key: 'grade' | 'credits', value: string) =>
    setCourses((prev) => prev.map((row, index) => (index === i ? { ...row, [key]: value } : row)));
  const result = semesterResult || courseResult;
  const copyText = result ? `CGPA ${result.cgpa} (${result.percentage}%) over ${result.totalCredits} credit hours.`
    : plan ? `To finish at ${plan.targetCgpa}, average ${plan.requiredGpa} GPA over the remaining credits. Best possible is ${plan.bestPossible}.`
      : '';
  return (
    <div className="tool">
      <SelectIn id="cgpa-mode" label="Calculate from" value={mode} onChange={setMode} options={[
        ['semesters', 'Semester GPAs'], ['courses', 'Course grades'], ['target', 'Target CGPA planner'],
      ]} />
      {mode === 'semesters' && (
        <>
          {rows.map((row, i) => (
            <div className="field-row" key={i}>
              <NumIn id={`cgpa-gpa-${i}`} label={`Semester ${i + 1} GPA (0 to 4)`} value={row.gpa} onChange={(v) => updateRow(i, 'gpa', v)} placeholder="3.50" />
              <NumIn id={`cgpa-credits-${i}`} label={`Semester ${i + 1} credit hours`} value={row.credits} onChange={(v) => updateRow(i, 'credits', v)} placeholder="18" />
            </div>
          ))}
          <div className="tool-actions">
            <button type="button" className="btn btn-ghost" aria-label="Add another semester" onClick={() => setRows((prev) => [...prev, { gpa: '', credits: '' }])}>Add semester</button>
            {rows.length > 1 && (
              <button type="button" className="btn btn-ghost" aria-label="Remove the last semester" onClick={() => setRows((prev) => prev.slice(0, -1))}>Remove last</button>
            )}
          </div>
        </>
      )}
      {mode === 'courses' && (
        <>
          <p className="muted">Letter grades use A = 4.0, B+ = 3.3, B = 3.0 and so on. You can also type grade points directly.</p>
          {courses.map((row, i) => (
            <div className="field-row" key={i}>
              <div className="field">
                <label htmlFor={`cgpa-grade-${i}`}>Course {i + 1} grade</label>
                <input id={`cgpa-grade-${i}`} type="text" value={row.grade} placeholder="A, B+ or 3.7" onChange={(e) => updateCourse(i, 'grade', e.target.value)} />
              </div>
              <NumIn id={`cgpa-course-credits-${i}`} label={`Course ${i + 1} credit hours`} value={row.credits} onChange={(v) => updateCourse(i, 'credits', v)} placeholder="3" />
            </div>
          ))}
          <div className="tool-actions">
            <button type="button" className="btn btn-ghost" aria-label="Add another course" onClick={() => setCourses((prev) => [...prev, { grade: '', credits: '' }])}>Add course</button>
            {courses.length > 1 && (
              <button type="button" className="btn btn-ghost" aria-label="Remove the last course" onClick={() => setCourses((prev) => prev.slice(0, -1))}>Remove last</button>
            )}
          </div>
        </>
      )}
      {mode === 'target' && (
        <div className="field-row">
          <NumIn id="cgpa-current" label="Current CGPA" value={currentCgpa} onChange={setCurrentCgpa} placeholder="3.20" />
          <NumIn id="cgpa-completed" label="Credit hours completed" value={completed} onChange={setCompleted} placeholder="90" />
          <NumIn id="cgpa-remaining" label="Credit hours remaining" value={remaining} onChange={setRemaining} placeholder="30" />
          <NumIn id="cgpa-target" label="Target CGPA" value={targetCgpa} onChange={setTargetCgpa} placeholder="3.50" />
        </div>
      )}
      <ErrorBox message={semesterError || courseError || planError} />
      {result && (
        <Stats items={[
          ['CGPA', result.cgpa], ['Percentage guide', `${result.percentage}%`],
          ['Grade band', result.grade], ['Total credit hours', result.totalCredits],
        ]} />
      )}
      {plan && (
        <>
          <Stats items={[
            ['GPA needed from now', plan.alreadySecured ? 'Already secured' : plan.requiredGpa],
            ['Best possible CGPA', plan.bestPossible], ['Total credit hours', plan.totalCredits],
          ]} />
          <p className="muted" aria-live="polite">
            {plan.alreadySecured
              ? `Even with the lowest grades from here, you stay at or above ${plan.targetCgpa}.`
              : plan.possible
                ? `Average ${plan.requiredGpa} GPA over the remaining credits to finish at ${plan.targetCgpa}.`
                : `${plan.targetCgpa} is out of reach now. Straight 4.0 grades from here reach ${plan.bestPossible}.`}
          </p>
        </>
      )}
      <Actions copyText={copyText} onReset={() => {
        setMode('semesters'); setRows([{ gpa: '', credits: '' }, { gpa: '', credits: '' }]);
        setCourses([{ grade: '', credits: '' }, { grade: '', credits: '' }]);
        setCurrentCgpa(''); setCompleted(''); setRemaining(''); setTargetCgpa('3.5');
      }} />
    </div>
  );
}

export function DateDifferenceCalculator() {
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [r, error] = attempt(() => (from && to ? dateDifference(from, to) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="date-from">First date</label><input id="date-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="field"><label htmlFor="date-to">Second date</label><input id="date-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Days', r.days], ['Weeks', `${r.weeks} + ${r.extraDays} days`], ['Years and months', `${r.years} y, ${r.months} m`]]} />}
      <Actions copyText={r ? `${r.days} days between ${from} and ${to}.` : ''} onReset={() => { setFrom(''); setTo(''); }} />
    </div>
  );
}

export function AspectRatioCalculator() {
  const [mode, setMode] = useState('width');
  const [width, setWidth] = useState('1920'); const [height, setHeight] = useState('1080');
  const [newWidth, setNewWidth] = useState(''); const [newHeight, setNewHeight] = useState('');
  const [maxWidth, setMaxWidth] = useState('800'); const [maxHeight, setMaxHeight] = useState('800');
  const [allowUpscale, setAllowUpscale] = useState(false);
  const [r, error] = attempt(() => (width && height
    ? aspectRatio(width, height, mode === 'width' ? newWidth : '', mode === 'height' ? newHeight : '') : null));
  const [fit, fitError] = attempt(() => (mode === 'fit' && width && height && maxWidth && maxHeight
    ? aspectFit(width, height, maxWidth, maxHeight, { allowUpscale }) : null));
  const copyText = fit ? `${width}x${height} fits as ${fit.width}x${fit.height} (${fit.ratio}, ${fit.scalePercent}% scale).`
    : r ? `Aspect ratio ${r.ratio}${r.newHeight !== undefined ? `, height ${r.newHeight} for width ${newWidth}` : ''}${r.newWidth !== undefined ? `, width ${r.newWidth} for height ${newHeight}` : ''}.`
      : '';
  return (
    <div className="tool">
      <div className="field-row">
        <NumIn id="ratio-width" label="Original width" value={width} onChange={setWidth} />
        <NumIn id="ratio-height" label="Original height" value={height} onChange={setHeight} />
      </div>
      <SelectIn id="ratio-mode" label="Resize by" value={mode} onChange={setMode} options={[
        ['width', 'New width, find the height'], ['height', 'New height, find the width'],
        ['fit', 'Fit inside a box (thumbnail or upload limit)'], ['ratio', 'Ratio only'],
      ]} />
      {mode === 'width' && <NumIn id="ratio-new" label="New width" value={newWidth} onChange={setNewWidth} placeholder="1280" />}
      {mode === 'height' && <NumIn id="ratio-new-height" label="New height" value={newHeight} onChange={setNewHeight} placeholder="720" />}
      {mode === 'fit' && (
        <>
          <div className="field-row">
            <NumIn id="ratio-max-width" label="Maximum width" value={maxWidth} onChange={setMaxWidth} />
            <NumIn id="ratio-max-height" label="Maximum height" value={maxHeight} onChange={setMaxHeight} />
          </div>
          <Check label="Allow enlarging smaller images" checked={allowUpscale} onChange={setAllowUpscale} />
        </>
      )}
      <ErrorBox message={error || fitError} />
      {r && (
        <Stats items={[
          ['Aspect ratio', r.ratio], ['Nearest common', r.nearestCommon],
          ['Orientation', r.orientation], ['Megapixels', r.megapixels],
          ...(r.newHeight !== undefined ? [['Matching height', r.newHeight] as [string, number]] : []),
          ...(r.newWidth !== undefined ? [['Matching width', r.newWidth] as [string, number]] : []),
          ...(fit ? [['Fits as', `${fit.width} x ${fit.height}`] as [string, string]] : []),
          ...((fit?.scalePercent ?? r.scalePercent) !== undefined
            ? [['Scale', `${fit?.scalePercent ?? r.scalePercent}%`] as [string, string]] : []),
        ]} />
      )}
      <Actions copyText={copyText} onReset={() => {
        setMode('width'); setWidth(''); setHeight(''); setNewWidth(''); setNewHeight('');
        setMaxWidth('800'); setMaxHeight('800'); setAllowUpscale(false);
      }} />
    </div>
  );
}

export function FileSizeConverter() {
  const [mode, setMode] = useState('convert');
  const [value, setValue] = useState(''); const [from, setFrom] = useState('MB'); const [to, setTo] = useState('KB');
  const [speed, setSpeed] = useState('50');
  const units = Object.keys(FILE_SIZE_UNITS);
  const trim = (n: number) => Number(n.toPrecision(8));
  const [r, error] = attempt(() => (value ? convertFileSize(value, from, to) : null));
  const [transfer, transferError] = attempt(() => (mode === 'download' && value && speed ? downloadTime(value, from, speed) : null));
  const allUnits = r ? units.map((unit) => `${unit}: ${trim(r.all[unit])}`).join('\n') : '';
  return (
    <div className="tool">
      <SelectIn id="size-mode" label="Calculate" value={mode} onChange={setMode} options={[
        ['convert', 'Convert between units'], ['all', 'Show in every unit'],
        ['download', 'Download or upload time'],
      ]} />
      <div className="field-row">
        <NumIn id="size-value" label="File size" value={value} onChange={setValue} placeholder="2.5" />
        <SelectIn id="size-from" label="Unit" value={from} onChange={setFrom} options={units.map((u) => [u, u] as [string, string])} />
        {mode === 'convert' && <SelectIn id="size-to" label="Convert to" value={to} onChange={setTo} options={units.map((u) => [u, u] as [string, string])} />}
        {mode === 'download' && <NumIn id="size-speed" label="Connection speed (Mbps)" value={speed} onChange={setSpeed} placeholder="50" />}
      </div>
      {mode === 'convert' && (
        <div className="tool-actions">
          <button type="button" className="btn btn-ghost" aria-label="Swap the from and to units" onClick={() => { setFrom(to); setTo(from); }}>Swap units</button>
        </div>
      )}
      <p className="muted">KB, MB and GB use 1,000 steps, as most portals do. KiB, MiB and GiB use 1,024 steps.</p>
      <ErrorBox message={error || transferError} />
      {r && mode === 'convert' && <Stats items={[[to, trim(r.result)], ['Bytes', r.bytes], ['Bits', r.bits], ['Readable', r.human]]} />}
      {r && mode === 'all' && <OutputArea id="size-all" label="This size in every unit" value={allUnits} rows={10} />}
      {transfer && (
        <>
          <Stats items={[['Transfer time', transfer.label], ['File size', transfer.human], ['Megabits', transfer.megabits]]} />
          <p className="muted" aria-live="polite">At a steady {speed} Mbps. Real speeds vary, so treat this as a guide.</p>
        </>
      )}
      <Actions
        copyText={transfer ? `${value} ${from} takes about ${transfer.label} at ${speed} Mbps.`
          : mode === 'all' ? allUnits : r ? `${value} ${from} = ${trim(r.result)} ${to}` : ''}
        onReset={() => { setMode('convert'); setValue(''); setFrom('MB'); setTo('KB'); setSpeed('50'); }}
      />
    </div>
  );
}

const WHATSAPP_TEMPLATES: Record<string, string> = {
  none: '',
  enquiry: 'Assalam o alaikum, I want to ask about your service.',
  order: 'Assalam o alaikum, I want to order. Please share the price and delivery time.',
  appointment: 'Assalam o alaikum, I want to book an appointment. What times are available?',
  quote: 'Assalam o alaikum, please send me a quotation for your service.',
  support: 'Assalam o alaikum, I need help with my order.',
};

export function WhatsappLinkGenerator() {
  const [mode, setMode] = useState('single');
  const [phone, setPhone] = useState(''); const [phones, setPhones] = useState('');
  const [template, setTemplate] = useState('none'); const [message, setMessage] = useState('');
  const [single, singleError] = attempt(() => (mode === 'single' && phone ? whatsappLink(phone, message) : ''));
  const [bulk, bulkError] = attempt(() => (mode === 'bulk' && phones ? whatsappLinks(phones, message) : null));
  const bulkOutput = bulk ? bulk.links.map((item) => item.link).join('\n') : '';
  return (
    <div className="tool">
      <SelectIn id="wa-mode" label="Make links for" value={mode} onChange={setMode} options={[
        ['single', 'One number'], ['bulk', 'Many numbers, one per line'],
      ]} />
      {mode === 'single' ? (
        <div className="field"><label htmlFor="wa-phone">WhatsApp number with country code</label>
          <input id="wa-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="923001234567" /></div>
      ) : (
        <TextIn id="wa-phones" label="WhatsApp numbers with country code, one per line" value={phones} onChange={setPhones}
          placeholder={'923001234567\n923331234567'} rows={6} />
      )}
      <SelectIn id="wa-template" label="Message template" value={template} onChange={(value) => {
        setTemplate(value); setMessage(WHATSAPP_TEMPLATES[value] ?? '');
      }} options={[
        ['none', 'No message, or write my own'], ['enquiry', 'General enquiry'], ['order', 'Place an order'],
        ['appointment', 'Book an appointment'], ['quote', 'Ask for a quotation'], ['support', 'Order support'],
      ]} />
      <TextIn id="wa-message" label="Pre-filled message (optional, edit freely)" value={message} onChange={setMessage} placeholder="Assalam o alaikum, I want to ask about your service." rows={3} />
      <ErrorBox message={singleError || bulkError} />
      {mode === 'single' && (
        <>
          <OutputArea id="wa-output" label="Your WhatsApp link" value={single ?? ''} rows={2} />
          {single && <p><a href={single} target="_blank" rel="noopener noreferrer">Test this link</a></p>}
        </>
      )}
      {mode === 'bulk' && bulk && (
        <>
          <p className="muted" aria-live="polite">
            {bulk.links.length} link{bulk.links.length === 1 ? '' : 's'} ready
            {bulk.errors.length ? `. ${bulk.errors.length} line${bulk.errors.length === 1 ? '' : 's'} skipped: ${bulk.errors.map((e) => `line ${e.line} (${e.phone})`).join(', ')} — add the country code.` : '.'}
          </p>
          <OutputArea id="wa-bulk-output" label="WhatsApp links, one per line" value={bulkOutput} rows={8} />
        </>
      )}
      <Actions copyText={mode === 'bulk' ? bulkOutput : (single ?? '')} copyLabel={mode === 'bulk' ? 'Copy all links' : 'Copy link'}
        onReset={() => { setMode('single'); setPhone(''); setPhones(''); setTemplate('none'); setMessage(''); }} />
    </div>
  );
}

export function UsernameGenerator() {
  const [name, setName] = useState('');
  const [r, error] = attempt(() => (name ? usernames(name, 20) : []));
  const output = r ? r.join('\n') : '';
  return (
    <div className="tool">
      <div className="field"><label htmlFor="username-name">Your name or keyword</label>
        <input id="username-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ahmed Saffar" /></div>
      <ErrorBox message={error} />
      <OutputArea id="username-output" label="Username ideas" value={output} rows={10} />
      <p className="muted">Ideas only. Availability depends on each platform, so check before you print it anywhere.</p>
      <Actions copyText={output} onReset={() => setName('')} />
    </div>
  );
}

export function BioGenerator() {
  const [name, setName] = useState(''); const [role, setRole] = useState('');
  const [city, setCity] = useState(''); const [tone, setTone] = useState('professional');
  const [platform, setPlatform] = useState('instagram');
  const [skill, setSkill] = useState(''); const [cta, setCta] = useState('');
  const [r, error] = attempt(() => (name && role ? bioIdeas({ name, role, city, tone, platform, skill, cta }) : []));
  const limit = BIO_LIMITS[platform] ?? 280;
  const output = r ? r.map((bio) => `${bio}  (${bio.length}/${limit})`).join('\n\n') : '';
  const copyText = r ? r.join('\n\n') : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="bio-name">Your name</label><input id="bio-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="bio-role">What you do</label><input id="bio-role" type="text" value={role} onChange={(e) => setRole(e.target.value)} placeholder="web developer" /></div>
        <div className="field"><label htmlFor="bio-city">City (optional)</label><input id="bio-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} /></div>
        <div className="field"><label htmlFor="bio-skill">Main skill (optional)</label><input id="bio-skill" type="text" value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="React and Next.js" /></div>
      </div>
      <div className="field-row">
        <SelectIn id="bio-platform" label="Platform (sets the character limit)" value={platform} onChange={setPlatform} options={[
          ['instagram', 'Instagram, 150 characters'], ['x', 'X, 160 characters'],
          ['tiktok', 'TikTok, 80 characters'], ['linkedin', 'LinkedIn headline, 220 characters'],
          ['general', 'General, 280 characters'],
        ]} />
        <SelectIn id="bio-tone" label="Tone" value={tone} onChange={setTone} options={[
          ['professional', 'Professional'], ['friendly', 'Friendly'],
          ['creative', 'Creative'], ['short', 'Short'],
        ]} />
        <div className="field"><label htmlFor="bio-cta">Call to action (optional)</label>
          <input id="bio-cta" type="text" value={cta} onChange={(e) => setCta(e.target.value)} placeholder="DM for work" /></div>
      </div>
      <ErrorBox message={error} />
      {r && r.length > 0 && <p className="muted" aria-live="polite">Every idea fits the {limit} character limit. Counts are shown after each bio.</p>}
      <OutputArea id="bio-output" label="Bio ideas, edit them to sound like you" value={output} rows={9} />
      <Actions copyText={copyText} copyLabel="Copy bios" onReset={() => {
        setName(''); setRole(''); setCity(''); setTone('professional');
        setPlatform('instagram'); setSkill(''); setCta('');
      }} />
    </div>
  );
}

export function GradientGenerator() {
  const [from, setFrom] = useState('#0ea5e9'); const [to, setTo] = useState('#1e3a8a'); const [angle, setAngle] = useState('90');
  const [css, error] = attempt(() => gradientCss(from, to, angle));
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="gradient-from">Start colour</label><input id="gradient-from" type="color" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="field"><label htmlFor="gradient-to">End colour</label><input id="gradient-to" type="color" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <NumIn id="gradient-angle" label="Angle in degrees" value={angle} onChange={setAngle} />
      </div>
      <div role="img" aria-label={`Gradient preview from ${from} to ${to}`}
        style={{ height: 120, borderRadius: 12, border: '1px solid #e5e7eb', background: `linear-gradient(${Number(angle) || 0}deg, ${from}, ${to})` }} />
      <ErrorBox message={error} />
      <OutputArea id="gradient-output" label="CSS" value={css ?? ''} rows={2} />
      <Actions copyText={css ?? ''} onReset={() => { setFrom('#0ea5e9'); setTo('#1e3a8a'); setAngle('90'); }} />
    </div>
  );
}

export function ColorPaletteGenerator() {
  const [seed, setSeed] = useState('#0ea5e9'); const [count, setCount] = useState('5');
  const [r, error] = attempt(() => colorPalette(seed, count));
  const output = r ? r.join('\n') : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="palette-seed">Starting colour</label><input id="palette-seed" type="color" value={seed} onChange={(e) => setSeed(e.target.value)} /></div>
        <NumIn id="palette-count" label="How many colours (3 to 8)" value={count} onChange={setCount} />
      </div>
      <ErrorBox message={error} />
      {r && (
        <div className="grid" aria-label="Generated palette">
          {r.map((hex) => (
            <div key={hex} className="card">
              <div role="img" aria-label={`Colour ${hex}`} style={{ height: 64, borderRadius: 8, background: hex, border: '1px solid #e5e7eb' }} />
              <p>{hex}</p>
              <CopyButton text={hex} label={`Copy ${hex}`} />
            </div>
          ))}
        </div>
      )}
      <OutputArea id="palette-output" label="All colours" value={output} rows={6} />
      <Actions copyText={output} onReset={() => { setSeed('#0ea5e9'); setCount('5'); }} />
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import {
  aspectRatio, bioIdeas, cgpa, characterStats, cleanSpaces, colorPalette, compoundInterest,
  convertFileSize, csvToJson, dateDifference, decodeJwt, diffLines, discount, explainCron,
  extractContacts, findReplace, gradientCss, htmlEntities, jsonToCsv, markdownToHtml,
  marksPercentage, metaTags, numberToWords, readingTime, robotsTxt, romanNumeral, sortLines,
  testRegex, usernames, whatsappLink, wordFrequency, FILE_SIZE_UNITS,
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
  const s = characterStats(text);
  const summary = `Characters: ${s.characters}\nWithout spaces: ${s.charactersNoSpaces}\nWords: ${s.words}\nLines: ${s.lines}\nSize: ${s.bytes} bytes`;
  return (
    <div className="tool">
      <TextIn id="char-input" label="Your text" value={text} onChange={setText} placeholder="Type or paste text to count characters." />
      <Stats items={[['Characters', s.characters], ['Without spaces', s.charactersNoSpaces], ['Words', s.words], ['Lines', s.lines], ['Bytes (UTF-8)', s.bytes]]} />
      <Actions copyText={text ? summary : ''} onReset={() => setText('')} />
    </div>
  );
}

export function ReadingTimeCalculator() {
  const [text, setText] = useState('');
  const [wpm, setWpm] = useState('200');
  const [r, error] = attempt(() => (text ? readingTime(text, Number(wpm)) : null));
  return (
    <div className="tool">
      <TextIn id="read-input" label="Your text" value={text} onChange={setText} placeholder="Paste an article, essay or script." rows={9} />
      <NumIn id="read-wpm" label="Reading speed (words per minute)" value={wpm} onChange={setWpm} />
      <ErrorBox message={error} />
      {r && <Stats items={[['Words', r.words], ['Reading time', `${r.minutes} min`], ['Seconds', r.seconds], ['Speaking time', `${r.speakingMinutes} min`]]} />}
      <Actions copyText={r ? `${r.words} words, about ${r.minutes} minutes to read.` : ''} onReset={() => { setText(''); setWpm('200'); }} />
    </div>
  );
}

export function SortLines() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState('az');
  const [r, error] = attempt(() => (text ? sortLines(text, mode) : null));
  return (
    <div className="tool">
      <TextIn id="sort-input" label="Your list, one item per line" value={text} onChange={setText} placeholder={'banana\napple\ncherry'} />
      <div className="field">
        <label htmlFor="sort-mode">Sort by</label>
        <select id="sort-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="az">A to Z</option><option value="za">Z to A</option>
          <option value="length-asc">Shortest first</option><option value="length-desc">Longest first</option>
          <option value="numeric">Numbers, smallest first</option><option value="reverse">Reverse the list</option>
          <option value="shuffle">Shuffle randomly</option>
        </select>
      </div>
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">{r.count} lines sorted.</p>}
      <OutputArea id="sort-output" label="Sorted list" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={() => { setText(''); setMode('az'); }} />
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
  const [r, error] = attempt(() => (text && find ? findReplace(text, find, replace, { caseSensitive, regex }) : null));
  return (
    <div className="tool">
      <TextIn id="fr-input" label="Your text" value={text} onChange={setText} placeholder="Paste the text you want to change." />
      <div className="field-row">
        <div className="field"><label htmlFor="fr-find">Find</label><input id="fr-find" type="text" value={find} onChange={(e) => setFind(e.target.value)} /></div>
        <div className="field"><label htmlFor="fr-replace">Replace with</label><input id="fr-replace" type="text" value={replace} onChange={(e) => setReplace(e.target.value)} /></div>
      </div>
      <label className="check"><input type="checkbox" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} /> Match capital and small letters exactly</label>
      <label className="check"><input type="checkbox" checked={regex} onChange={(e) => setRegex(e.target.checked)} /> Treat Find as a regular expression</label>
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">Replaced {r.matches} match{r.matches === 1 ? '' : 'es'}.</p>}
      <OutputArea id="fr-output" label="Result" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={() => { setText(''); setFind(''); setReplace(''); setCaseSensitive(false); setRegex(false); }} />
    </div>
  );
}

export function ExtractEmailsUrls() {
  const [text, setText] = useState('');
  const [r, error] = attempt(() => (text ? extractContacts(text) : null));
  const output = r ? [...r.emails, ...r.urls].join('\n') : '';
  return (
    <div className="tool">
      <TextIn id="extract-input" label="Text containing emails or links" value={text} onChange={setText} placeholder="Paste a page, document or list. Duplicates are removed." rows={9} />
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">Found {r.emails.length} email{r.emails.length === 1 ? '' : 's'} and {r.urls.length} link{r.urls.length === 1 ? '' : 's'}.</p>}
      <OutputArea id="extract-output" label="Emails and links, one per line" value={output} />
      <Actions copyText={output} onReset={() => setText('')} />
    </div>
  );
}

export function WordFrequency() {
  const [text, setText] = useState('');
  const [r, error] = attempt(() => (text ? wordFrequency(text, 30) : null));
  const output = r ? r.top.map((w) => `${w.word}: ${w.count} (${w.percent}%)`).join('\n') : '';
  return (
    <div className="tool">
      <TextIn id="freq-input" label="Your text" value={text} onChange={setText} placeholder="Paste an essay, article or page copy." rows={9} />
      <ErrorBox message={error} />
      {r && <Stats items={[['Total words', r.total], ['Unique words', r.unique]]} />}
      <OutputArea id="freq-output" label="Most used words" value={output} rows={10} />
      <Actions copyText={output} onReset={() => setText('')} />
    </div>
  );
}

export function TextDiffChecker() {
  const [a, setA] = useState(''); const [b, setB] = useState('');
  const [r, error] = attempt(() => (a || b ? diffLines(a, b) : null));
  const output = r ? r.rows.map((row) => `${row.type === 'added' ? '+ ' : row.type === 'removed' ? '- ' : '  '}${row.text}`).join('\n') : '';
  return (
    <div className="tool">
      <div className="field-row">
        <TextIn id="diff-a" label="Original text" value={a} onChange={setA} placeholder="First version, one line at a time." />
        <TextIn id="diff-b" label="Changed text" value={b} onChange={setB} placeholder="Second version." />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Added lines', r.added], ['Removed lines', r.removed], ['Unchanged', r.same]]} />}
      <OutputArea id="diff-output" label="Differences (+ added, - removed)" value={output} rows={10} />
      <Actions copyText={output} onReset={() => { setA(''); setB(''); }} />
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

function ConvertTool({ id, inputLabel, outputLabel, placeholder, convert }: {
  id: string; inputLabel: string; outputLabel: string; placeholder: string; convert: (text: string) => string;
}) {
  const [text, setText] = useState('');
  const [r, error] = attempt(() => (text ? convert(text) : ''));
  return (
    <div className="tool">
      <TextIn id={`${id}-input`} label={inputLabel} value={text} onChange={setText} placeholder={placeholder} rows={9} />
      <ErrorBox message={error} />
      <OutputArea id={`${id}-output`} label={outputLabel} value={r ?? ''} rows={9} />
      <Actions copyText={r ?? ''} onReset={() => setText('')} />
    </div>
  );
}

export function CsvToJson() {
  return <ConvertTool id="csv-json" inputLabel="CSV with a header row" outputLabel="JSON" placeholder={'name,marks\nAli,90\nSara,85'} convert={csvToJson} />;
}
export function JsonToCsv() {
  return <ConvertTool id="json-csv" inputLabel="JSON array of objects" outputLabel="CSV" placeholder={'[{"name":"Ali","marks":90}]'} convert={jsonToCsv} />;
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

export function RegexTester() {
  const [pattern, setPattern] = useState('\\b\\w+@\\w+\\.com\\b');
  const [flags, setFlags] = useState('gi');
  const [text, setText] = useState('');
  const [r, error] = attempt(() => (pattern && text ? testRegex(pattern, flags, text) : null));
  const output = r ? r.matches.map((m) => `${m.match}  (at ${m.index}${m.groups.length ? `, groups: ${m.groups.map((g) => g ?? '').join(', ')}` : ''})`).join('\n') : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="regex-pattern">Pattern</label><input id="regex-pattern" type="text" value={pattern} onChange={(e) => setPattern(e.target.value)} /></div>
        <div className="field"><label htmlFor="regex-flags">Flags (g, i, m, s, u, y)</label><input id="regex-flags" type="text" value={flags} onChange={(e) => setFlags(e.target.value)} /></div>
      </div>
      <TextIn id="regex-text" label="Test text" value={text} onChange={setText} placeholder="Paste text to search." />
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">{r.count} match{r.count === 1 ? '' : 'es'} found.</p>}
      <OutputArea id="regex-output" label="Matches" value={output} rows={8} />
      <Actions copyText={output} onReset={() => { setPattern(''); setFlags('g'); setText(''); }} />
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
  const [html, error] = attempt(() => (text ? markdownToHtml(text) : ''));
  return (
    <div className="tool">
      <TextIn id="md-input" label="Markdown" value={text} onChange={setText} placeholder="# Heading" rows={9} />
      <ErrorBox message={error} />
      <div className="field">
        <span id="md-preview-label"><strong>Preview</strong></span>
        {/* markdownToHtml escapes all input first; no raw HTML from the user can run. */}
        <div className="panel" role="region" aria-labelledby="md-preview-label" dangerouslySetInnerHTML={{ __html: html || '' }} />
      </div>
      <OutputArea id="md-output" label="HTML output" value={html ?? ''} rows={8} />
      <Actions copyText={html ?? ''} onReset={() => setText('')} />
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
  const [sitemap, setSitemap] = useState(''); const [disallow, setDisallow] = useState('/admin/\n/search/');
  const output = robotsTxt({ sitemap, disallow });
  return (
    <div className="tool">
      <div className="field"><label htmlFor="robots-sitemap">Sitemap URL (optional)</label>
        <input id="robots-sitemap" type="url" value={sitemap} onChange={(e) => setSitemap(e.target.value)} placeholder="https://example.com/sitemap.xml" /></div>
      <TextIn id="robots-disallow" label="Paths to block, one per line" value={disallow} onChange={setDisallow} placeholder={'/admin/\n/private/'} rows={4} />
      <OutputArea id="robots-output" label="robots.txt" value={output} rows={8} />
      <Actions copyText={output} onReset={() => { setSitemap(''); setDisallow(''); }} />
    </div>
  );
}

/* ---------------- Calculators and student ---------------- */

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
  const [obtained, setObtained] = useState(''); const [total, setTotal] = useState('');
  const [r, error] = attempt(() => (obtained && total ? marksPercentage(obtained, total) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <NumIn id="marks-obtained" label="Marks obtained" value={obtained} onChange={setObtained} placeholder="450" />
        <NumIn id="marks-total" label="Total marks" value={total} onChange={setTotal} placeholder="550" />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Percentage', `${r.percent}%`], ['Grade band', r.grade], ['Marks lost', r.lost]]} />}
      <p className="muted">Grade bands are a common guide only. Your board or university scale is the one that counts.</p>
      <Actions copyText={r ? `${obtained} of ${total} is ${r.percent}%.` : ''} onReset={() => { setObtained(''); setTotal(''); }} />
    </div>
  );
}

export function CgpaCalculator() {
  const [rows, setRows] = useState([{ gpa: '', credits: '' }, { gpa: '', credits: '' }, { gpa: '', credits: '' }, { gpa: '', credits: '' }]);
  const [r, error] = attempt(() => (rows.some((row) => row.gpa || row.credits) ? cgpa(rows) : null));
  const update = (i: number, key: 'gpa' | 'credits', value: string) =>
    setRows((prev) => prev.map((row, index) => (index === i ? { ...row, [key]: value } : row)));
  return (
    <div className="tool">
      {rows.map((row, i) => (
        <div className="field-row" key={i}>
          <NumIn id={`cgpa-gpa-${i}`} label={`Semester ${i + 1} GPA (0 to 4)`} value={row.gpa} onChange={(v) => update(i, 'gpa', v)} placeholder="3.50" />
          <NumIn id={`cgpa-credits-${i}`} label={`Semester ${i + 1} credit hours`} value={row.credits} onChange={(v) => update(i, 'credits', v)} placeholder="18" />
        </div>
      ))}
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" aria-label="Add another semester" onClick={() => setRows((prev) => [...prev, { gpa: '', credits: '' }])}>Add semester</button>
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['CGPA', r.cgpa], ['Total credit hours', r.totalCredits], ['Semesters', r.semesters]]} />}
      <Actions copyText={r ? `CGPA ${r.cgpa} over ${r.totalCredits} credit hours.` : ''} onReset={() => setRows([{ gpa: '', credits: '' }, { gpa: '', credits: '' }])} />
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
  const [width, setWidth] = useState('1920'); const [height, setHeight] = useState('1080'); const [newWidth, setNewWidth] = useState('');
  const [r, error] = attempt(() => (width && height ? aspectRatio(width, height, newWidth) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <NumIn id="ratio-width" label="Width" value={width} onChange={setWidth} />
        <NumIn id="ratio-height" label="Height" value={height} onChange={setHeight} />
        <NumIn id="ratio-new" label="New width (optional)" value={newWidth} onChange={setNewWidth} placeholder="1280" />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Aspect ratio', r.ratio], ['Decimal', r.decimal], ...(r.newHeight !== undefined ? [['Matching height', r.newHeight] as [string, number]] : [])]} />}
      <Actions copyText={r ? `Aspect ratio ${r.ratio}${r.newHeight !== undefined ? `, height ${r.newHeight} for width ${newWidth}` : ''}.` : ''} onReset={() => { setWidth(''); setHeight(''); setNewWidth(''); }} />
    </div>
  );
}

export function FileSizeConverter() {
  const [value, setValue] = useState(''); const [from, setFrom] = useState('MB'); const [to, setTo] = useState('KB');
  const [r, error] = attempt(() => (value ? convertFileSize(value, from, to) : null));
  const units = Object.keys(FILE_SIZE_UNITS);
  return (
    <div className="tool">
      <div className="field-row">
        <NumIn id="size-value" label="File size" value={value} onChange={setValue} placeholder="2.5" />
        <div className="field"><label htmlFor="size-from">From</label>
          <select id="size-from" value={from} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</select></div>
        <div className="field"><label htmlFor="size-to">To</label>
          <select id="size-to" value={to} onChange={(e) => setTo(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</select></div>
      </div>
      <p className="muted">KB, MB and GB use 1,000 steps, as most portals do. KiB, MiB and GiB use 1,024 steps.</p>
      <ErrorBox message={error} />
      {r && <Stats items={[[`${to}`, Number(r.result.toPrecision(8))], ['Bytes', r.bytes], ['Bits', r.bits]]} />}
      <Actions copyText={r ? `${value} ${from} = ${Number(r.result.toPrecision(8))} ${to}` : ''} onReset={() => { setValue(''); setFrom('MB'); setTo('KB'); }} />
    </div>
  );
}

/* ---------------- Creator ---------------- */

export function WhatsappLinkGenerator() {
  const [phone, setPhone] = useState(''); const [message, setMessage] = useState('');
  const [r, error] = attempt(() => (phone ? whatsappLink(phone, message) : ''));
  return (
    <div className="tool">
      <div className="field"><label htmlFor="wa-phone">WhatsApp number with country code</label>
        <input id="wa-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="923001234567" /></div>
      <TextIn id="wa-message" label="Pre-filled message (optional)" value={message} onChange={setMessage} placeholder="Assalam o alaikum, I want to ask about your service." rows={3} />
      <ErrorBox message={error} />
      <OutputArea id="wa-output" label="Your WhatsApp link" value={r ?? ''} rows={2} />
      {r && <p><a href={r} target="_blank" rel="noopener noreferrer">Test this link</a></p>}
      <Actions copyText={r ?? ''} onReset={() => { setPhone(''); setMessage(''); }} />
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
  const [r, error] = attempt(() => (name && role ? bioIdeas({ name, role, city, tone }) : []));
  const output = r ? r.join('\n\n') : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="bio-name">Your name</label><input id="bio-name" type="text" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label htmlFor="bio-role">What you do</label><input id="bio-role" type="text" value={role} onChange={(e) => setRole(e.target.value)} placeholder="web developer" /></div>
        <div className="field"><label htmlFor="bio-city">City (optional)</label><input id="bio-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} /></div>
        <div className="field"><label htmlFor="bio-tone">Tone</label>
          <select id="bio-tone" value={tone} onChange={(e) => setTone(e.target.value)}>
            <option value="professional">Professional</option><option value="friendly">Friendly</option><option value="short">Short</option>
          </select></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="bio-output" label="Bio ideas, edit them to sound like you" value={output} rows={8} />
      <Actions copyText={output} onReset={() => { setName(''); setRole(''); setCity(''); setTone('professional'); }} />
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

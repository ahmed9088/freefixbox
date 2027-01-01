'use client';
import { useEffect, useRef, useState } from 'react';
import {
  attendance, captionIdeas, checkSocialSize, citation, COMMON_TIME_ZONES, convertTimeZone,
  formatInstagramCaption, formatSql, formatXml, gradeCalculator, gstCalculator, htaccessFile,
  htmlToMarkdown, keywordDensity, loanCalculator, minifyCss, minifyJs, numberBase, readability,
  screenPpi, searchEmojis, sitemapXml, splitSpeechChunks, utmBuilder, yamlToJson,
} from '@/lib/wave5Logic';
import { Actions, CopyButton, ErrorBox, OutputArea, attempt } from './shared';
import { downloadBlob } from './fileShared';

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
function In({ id, label, value, onChange, placeholder, type = 'text' }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} inputMode={type === 'number' ? 'decimal' : undefined}
        value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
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
function DownloadText({ text, name, label }: { text: string; name: string; label: string }) {
  return (
    <button type="button" className="btn btn-ghost" disabled={!text} aria-label={label}
      onClick={() => downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), name)}>
      Download
    </button>
  );
}

/* ---------------- Text ---------------- */

export function ReadabilityChecker() {
  const [text, setText] = useState('');
  const [r, error] = attempt(() => (text.trim() ? readability(text) : null));
  const summary = r ? `Flesch reading ease: ${r.flesch} (${r.level}). Grade level: ${r.grade}. ${r.words} words, ${r.sentences} sentences.` : '';
  return (
    <div className="tool">
      <TextIn id="readability-input" label="Your text" value={text} onChange={setText}
        placeholder="Paste an essay, article or web page text. At least 10 words." rows={9} />
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Reading ease', r.flesch], ['Grade level', r.grade], ['Words', r.words],
            ['Sentences', r.sentences], ['Words per sentence', r.wordsPerSentence], ['Complex words', r.complexWords]]} />
          <p className="muted" aria-live="polite">{r.level}. Shorter sentences and simpler words raise the score.</p>
        </>
      )}
      <Actions copyText={summary} onReset={() => setText('')} />
    </div>
  );
}

export function KeywordDensityChecker() {
  const [text, setText] = useState('');
  const [phrase, setPhrase] = useState('');
  const [r, error] = attempt(() => (text.trim() ? keywordDensity(text, phrase) : null));
  return (
    <div className="tool">
      <TextIn id="keyword-input" label="Your text" value={text} onChange={setText}
        placeholder="Paste the article or page text you want to check." rows={9} />
      <In id="keyword-phrase" label="Keyword or phrase to measure (optional)" value={phrase} onChange={setPhrase}
        placeholder="For example: free pdf tools" />
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Total words', r.totalWords], ['Unique words', r.uniqueWords],
            ...(r.phrase ? [['Phrase count', r.phrase.count], ['Phrase density', `${r.phrase.percent}%`]] as [string, string | number][] : [])]} />
          <ul className="palette-list" aria-label="Most used words">
            {r.top.map((w) => <li key={w.word}><span className="file-name">{w.word}</span><span className="muted">{w.count} times, {w.percent}%</span></li>)}
          </ul>
        </>
      )}
      <Actions copyText={r ? r.top.map((w) => `${w.word}: ${w.count} (${w.percent}%)`).join('\n') : ''}
        onReset={() => { setText(''); setPhrase(''); }} />
    </div>
  );
}

export function HtmlToMarkdown() {
  const [html, setHtml] = useState('');
  const [r, error] = attempt(() => (html.trim() ? htmlToMarkdown(html) : ''));
  return (
    <div className="tool">
      <TextIn id="html-md-input" label="HTML" value={html} onChange={setHtml}
        placeholder="<h1>Title</h1><p>Some <strong>bold</strong> text and a <a href=&quot;https://example.com&quot;>link</a>.</p>" rows={8} />
      <p className="muted">Basic conversion for headings, paragraphs, links, images, lists, quotes and code. Complex tables and layouts are simplified to plain text.</p>
      <ErrorBox message={error} />
      <OutputArea id="html-md-output" label="Markdown" value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="converted.md" label="Download the Markdown file" />
      </div>
      <Actions copyText="" onReset={() => setHtml('')} />
    </div>
  );
}

/* ---------------- Creator ---------------- */

export function UtmBuilder() {
  const [url, setUrl] = useState(''); const [source, setSource] = useState('');
  const [medium, setMedium] = useState(''); const [campaign, setCampaign] = useState('');
  const [term, setTerm] = useState(''); const [content, setContent] = useState('');
  const ready = url && source && medium && campaign;
  const [r, error] = attempt(() => (ready ? utmBuilder({ url, source, medium, campaign, term, content }) : ''));
  return (
    <div className="tool">
      <In id="utm-url" label="Page URL" value={url} onChange={setUrl} placeholder="https://yourwebsite.com/tools/" />
      <div className="field-row">
        <In id="utm-source" label="Source (where the click comes from)" value={source} onChange={setSource} placeholder="instagram" />
        <In id="utm-medium" label="Medium (type of link)" value={medium} onChange={setMedium} placeholder="social" />
        <In id="utm-campaign" label="Campaign name" value={campaign} onChange={setCampaign} placeholder="launch_2027" />
      </div>
      <div className="field-row">
        <In id="utm-term" label="Term (optional, paid keywords)" value={term} onChange={setTerm} />
        <In id="utm-content" label="Content (optional, which link)" value={content} onChange={setContent} placeholder="bio_link" />
      </div>
      <ErrorBox message={error} />
      <OutputArea id="utm-output" label="Tracked link" value={r ?? ''} rows={3} />
      <Actions copyText={r ?? ''} onReset={() => { setUrl(''); setSource(''); setMedium(''); setCampaign(''); setTerm(''); setContent(''); }} />
    </div>
  );
}

export function CaptionGenerator() {
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('friendly');
  const [platform, setPlatform] = useState('instagram');
  const [r, error] = attempt(() => (topic.trim().length >= 2 ? captionIdeas({ topic, tone, platform }) : null));
  return (
    <div className="tool">
      <In id="caption-topic" label="What is the post about?" value={topic} onChange={setTopic}
        placeholder="For example: morning chai with friends" />
      <div className="field-row">
        <div className="field">
          <label htmlFor="caption-tone">Tone</label>
          <select id="caption-tone" value={tone} onChange={(e) => setTone(e.target.value)}>
            <option value="friendly">Friendly</option><option value="funny">Funny</option>
            <option value="professional">Professional</option><option value="motivational">Motivational</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="caption-platform">Platform</label>
          <select id="caption-platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="instagram">Instagram, with hashtags</option>
            <option value="other">Other, no hashtags</option>
          </select>
        </div>
      </div>
      <p className="muted">Ready-made caption templates filled with your topic. Edit them in your own voice before posting.</p>
      <ErrorBox message={error} />
      {r && (
        <ul className="palette-list" aria-label="Caption ideas">
          {r.map((caption) => (
            <li key={caption}><span>{caption}</span><CopyButton text={caption} label="Copy this caption" /></li>
          ))}
        </ul>
      )}
      <Actions copyText={r ? r.join('\n\n') : ''} onReset={() => { setTopic(''); setTone('friendly'); setPlatform('instagram'); }} />
    </div>
  );
}

export function InstagramCaptionFormatter() {
  const [text, setText] = useState('');
  const [separate, setSeparate] = useState(true);
  const [r, error] = attempt(() => (text.trim() ? formatInstagramCaption(text, { separateHashtags: separate }) : null));
  return (
    <div className="tool">
      <TextIn id="ig-caption-input" label="Your caption" value={text} onChange={setText}
        placeholder={'Write your caption with blank lines between paragraphs.\n\nPut hashtags on the last line.'} rows={8} />
      <label className="check">
        <input type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} />
        Move hashtags into their own block at the end
      </label>
      <p className="muted">Instagram removes blank lines when you paste. This keeps the gaps, then you paste the result into Instagram.</p>
      <ErrorBox message={error} />
      {r && <Stats items={[['Characters', r.characters], ['Hashtags', r.hashtags], ['Limit', '2,200']]} />}
      {r?.overLimit && <p className="tool-error" role="alert">This caption is over Instagram&apos;s 2,200 character limit.</p>}
      <OutputArea id="ig-caption-output" label="Formatted caption, ready to paste" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={() => { setText(''); setSeparate(true); }} />
    </div>
  );
}

export function EmojiPicker() {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState('');
  const groups = searchEmojis(query);
  return (
    <div className="tool">
      <In id="emoji-search" label="Search emojis" value={query} onChange={setQuery} placeholder="Try: love, chai, fire, study" />
      <div className="field">
        <label htmlFor="emoji-picked">Your picked emojis</label>
        <input id="emoji-picked" type="text" value={picked} onChange={(e) => setPicked(e.target.value)}
          placeholder="Tap emojis below to add them here" />
      </div>
      {groups.length === 0 && <p className="muted">No emojis match that search. Try a simpler word.</p>}
      {groups.map((group) => (
        <div key={group.name} className="field">
          <span className="muted">{group.name}</span>
          <div className="chip-row">
            {group.emojis.map(([emoji, words]) => (
              <button key={emoji} type="button" className="btn btn-ghost btn-small"
                aria-label={`Add ${words} emoji`} title={words}
                onClick={() => setPicked((p) => p + emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ))}
      <Actions copyText={picked} onReset={() => { setQuery(''); setPicked(''); }} />
    </div>
  );
}

/* ---------------- Developer ---------------- */

export function SqlFormatter() {
  const [sql, setSql] = useState('');
  const [r, error] = attempt(() => (sql.trim() ? formatSql(sql) : ''));
  return (
    <div className="tool">
      <TextIn id="sql-input" label="SQL query" value={sql} onChange={setSql}
        placeholder="select id, name from users where city = 'Lahore' order by name limit 10" rows={6} />
      <p className="muted">Basic formatting: main clauses on their own lines, SELECT columns listed one per line. Your query itself is never changed.</p>
      <ErrorBox message={error} />
      <OutputArea id="sql-output" label="Formatted SQL" value={r ?? ''} />
      <Actions copyText={r ?? ''} onReset={() => setSql('')} />
    </div>
  );
}

export function XmlFormatter() {
  const [xml, setXml] = useState('');
  const [r, error] = attempt(() => (xml.trim() ? formatXml(xml) : ''));
  return (
    <div className="tool">
      <TextIn id="xml-input" label="XML" value={xml} onChange={setXml}
        placeholder="<root><item id=&quot;1&quot;>Hello</item></root>" rows={7} />
      <ErrorBox message={error} />
      <OutputArea id="xml-output" label="Formatted XML" value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="formatted.xml" label="Download the formatted XML" />
      </div>
      <Actions copyText="" onReset={() => setXml('')} />
    </div>
  );
}

export function YamlToJson() {
  const [yaml, setYaml] = useState('');
  const [r, error] = attempt(() => (yaml.trim() ? yamlToJson(yaml) : ''));
  return (
    <div className="tool">
      <TextIn id="yaml-input" label="YAML" value={yaml} onChange={setYaml}
        placeholder={'name: FreeFixBox\nfree: true\ntools:\n  - pdf\n  - image'} rows={9} />
      <p className="muted">Handles maps, lists, nested values and simple flow values. Anchors, aliases, tags and multiple documents are not supported and will say so.</p>
      <ErrorBox message={error} />
      <OutputArea id="yaml-output" label="JSON" value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="converted.json" label="Download the JSON file" />
      </div>
      <Actions copyText="" onReset={() => setYaml('')} />
    </div>
  );
}

export function CssMinifier() {
  const [css, setCss] = useState('');
  const [r, error] = attempt(() => (css.trim() ? minifyCss(css) : null));
  return (
    <div className="tool">
      <TextIn id="css-input" label="CSS" value={css} onChange={setCss}
        placeholder={'.card {\n  color: #0b2a4a;\n  margin: 0px;\n}'} rows={8} />
      <ErrorBox message={error} />
      {r && <Stats items={[['Original', `${r.originalSize} chars`], ['Minified', `${r.minifiedSize} chars`], ['Saved', `${r.savingPercent}%`]]} />}
      <OutputArea id="css-output" label="Minified CSS" value={r?.css ?? ''} rows={5} />
      <div className="tool-actions">
        <CopyButton text={r?.css ?? ''} />
        <DownloadText text={r?.css ?? ''} name="styles.min.css" label="Download the minified CSS" />
      </div>
      <Actions copyText="" onReset={() => setCss('')} />
    </div>
  );
}

export function JavascriptMinifier() {
  const [js, setJs] = useState('');
  const [r, error] = attempt(() => (js.trim() ? minifyJs(js) : null));
  return (
    <div className="tool">
      <TextIn id="js-input" label="JavaScript" value={js} onChange={setJs}
        placeholder={'// greeting\nconst name = "Ahmed";\nconsole.log("Hello " + name);'} rows={8} />
      <p className="muted">Basic minifier: removes comments and extra spaces, keeps strings untouched. Test the result before using it in production, especially code with regular expressions.</p>
      <ErrorBox message={error} />
      {r && <Stats items={[['Original', `${r.originalSize} chars`], ['Minified', `${r.minifiedSize} chars`], ['Saved', `${r.savingPercent}%`]]} />}
      <OutputArea id="js-output" label="Minified JavaScript" value={r?.js ?? ''} rows={5} />
      <div className="tool-actions">
        <CopyButton text={r?.js ?? ''} />
        <DownloadText text={r?.js ?? ''} name="script.min.js" label="Download the minified JavaScript" />
      </div>
      <Actions copyText="" onReset={() => setJs('')} />
    </div>
  );
}

export function SitemapGenerator() {
  const [baseUrl, setBaseUrl] = useState('');
  const [paths, setPaths] = useState('/tools/\n/about/\n/contact/');
  const [r, error] = attempt(() => (baseUrl.trim() ? sitemapXml({ baseUrl, paths }) : null));
  return (
    <div className="tool">
      <In id="sitemap-base" label="Website address" value={baseUrl} onChange={setBaseUrl} placeholder="https://yourwebsite.com" />
      <TextIn id="sitemap-paths" label="Page paths, one per line" value={paths} onChange={setPaths}
        placeholder={'/tools/\n/about/'} rows={6} />
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">{r.count} URLs in the sitemap. Save it as sitemap.xml in your site root.</p>}
      <OutputArea id="sitemap-output" label="sitemap.xml" value={r?.xml ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r?.xml ?? ''} />
        <DownloadText text={r?.xml ?? ''} name="sitemap.xml" label="Download sitemap.xml" />
      </div>
      <Actions copyText="" onReset={() => { setBaseUrl(''); setPaths(''); }} />
    </div>
  );
}

export function HtaccessGenerator() {
  const [https, setHttps] = useState(true);
  const [wwwMode, setWwwMode] = useState('none');
  const [gzip, setGzip] = useState(true);
  const [cache, setCache] = useState(true);
  const [denyListing, setDenyListing] = useState(true);
  const text = htaccessFile({ forceHttps: https, wwwMode, gzip, cache, denyListing });
  return (
    <div className="tool">
      <label className="check"><input type="checkbox" checked={https} onChange={(e) => setHttps(e.target.checked)} /> Force HTTPS</label>
      <div className="field">
        <label htmlFor="htaccess-www">Domain style</label>
        <select id="htaccess-www" value={wwwMode} onChange={(e) => setWwwMode(e.target.value)}>
          <option value="none">Leave as it is</option>
          <option value="www">Always use www</option>
          <option value="nonwww">Never use www</option>
        </select>
      </div>
      <label className="check"><input type="checkbox" checked={gzip} onChange={(e) => setGzip(e.target.checked)} /> Compress text files (gzip)</label>
      <label className="check"><input type="checkbox" checked={cache} onChange={(e) => setCache(e.target.checked)} /> Browser caching for images, CSS and JavaScript</label>
      <label className="check"><input type="checkbox" checked={denyListing} onChange={(e) => setDenyListing(e.target.checked)} /> Hide directory listings</label>
      <p className="muted">For Apache hosting only. Test on a staging copy first, a wrong rule can take a site offline.</p>
      <OutputArea id="htaccess-output" label=".htaccess file" value={text} rows={12} />
      <div className="tool-actions">
        <CopyButton text={text} />
        <DownloadText text={text} name=".htaccess" label="Download the .htaccess file" />
      </div>
      <Actions copyText="" onReset={() => { setHttps(true); setWwwMode('none'); setGzip(true); setCache(true); setDenyListing(true); }} />
    </div>
  );
}

/* ---------------- Student ---------------- */

export function AttendanceCalculator() {
  const [attended, setAttended] = useState('');
  const [total, setTotal] = useState('');
  const [target, setTarget] = useState('75');
  const [r, error] = attempt(() => (attended && total ? attendance({ attended, total, target }) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <In id="att-attended" label="Classes attended" type="number" value={attended} onChange={setAttended} placeholder="60" />
        <In id="att-total" label="Total classes so far" type="number" value={total} onChange={setTotal} placeholder="90" />
        <In id="att-target" label="Required percentage" type="number" value={target} onChange={setTarget} />
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Your attendance', `${r.percent}%`], ['Required', `${r.target}%`],
            r.onTrack ? ['Classes you can miss', r.canMiss] : ['Classes to attend in a row', r.classesNeeded]]} />
          <p className="muted" aria-live="polite">
            {r.onTrack
              ? `You are on track. You can miss ${r.canMiss} more class${r.canMiss === 1 ? '' : 'es'} and stay at or above ${r.target}%.`
              : `Attend the next ${r.classesNeeded} class${r.classesNeeded === 1 ? '' : 'es'} in a row to reach ${r.target}%.`}
          </p>
        </>
      )}
      <Actions copyText={r ? `Attendance ${r.percent}%, target ${r.target}%.` : ''}
        onReset={() => { setAttended(''); setTotal(''); setTarget('75'); }} />
    </div>
  );
}

interface GradeRow { name: string; score: string; weight: string }
export function GradeCalculator() {
  const [rows, setRows] = useState<GradeRow[]>([
    { name: 'Subject 1', score: '', weight: '1' },
    { name: 'Subject 2', score: '', weight: '1' },
    { name: 'Subject 3', score: '', weight: '1' },
  ]);
  const update = (i: number, key: keyof GradeRow, value: string) =>
    setRows((rs) => rs.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));
  const [r, error] = attempt(() => (rows.some((row) => row.score.trim()) ? gradeCalculator(rows) : null));
  return (
    <div className="tool">
      {rows.map((row, i) => (
        <div key={i} className="field-row">
          <In id={`grade-name-${i}`} label={`Subject ${i + 1} name`} value={row.name} onChange={(v) => update(i, 'name', v)} />
          <In id={`grade-score-${i}`} label="Score (%)" type="number" value={row.score} onChange={(v) => update(i, 'score', v)} placeholder="80" />
          <In id={`grade-weight-${i}`} label="Weight (credit hours)" type="number" value={row.weight} onChange={(v) => update(i, 'weight', v)} />
        </div>
      ))}
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" aria-label="Add another subject"
          onClick={() => setRows((rs) => [...rs, { name: `Subject ${rs.length + 1}`, score: '', weight: '1' }])}>
          Add subject
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Remove the last subject" disabled={rows.length <= 1}
          onClick={() => setRows((rs) => rs.slice(0, -1))}>
          Remove last
        </button>
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Overall', `${r.percent}%`], ['Grade', r.grade], ['Total weight', r.totalWeight]]} />}
      <Actions copyText={r ? `Overall grade: ${r.percent}% (${r.grade})` : ''}
        onReset={() => setRows([{ name: 'Subject 1', score: '', weight: '1' }, { name: 'Subject 2', score: '', weight: '1' }, { name: 'Subject 3', score: '', weight: '1' }])} />
    </div>
  );
}

export function CitationGenerator() {
  const [type, setType] = useState('book');
  const [authors, setAuthors] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');
  const [publisher, setPublisher] = useState('');
  const [url, setUrl] = useState('');
  const [journal, setJournal] = useState('');
  const [volume, setVolume] = useState('');
  const [pages, setPages] = useState('');
  const ready = authors.trim() && title.trim();
  const [r, error] = attempt(() => (ready ? citation({ type, authors, title, year, publisher, url, journal, volume, pages }) : null));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="cite-type">Source type</label>
        <select id="cite-type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="book">Book</option>
          <option value="journal">Journal article</option>
          <option value="website">Website</option>
        </select>
      </div>
      <In id="cite-authors" label="Authors (separate with semicolons)" value={authors} onChange={setAuthors}
        placeholder="Ahmed Memon; Sara Khan" />
      <In id="cite-title" label="Title" value={title} onChange={setTitle} placeholder="Title of the book, article or page" />
      <div className="field-row">
        <In id="cite-year" label="Year" type="number" value={year} onChange={setYear} placeholder="2024" />
        {type !== 'journal' && (
          <In id="cite-publisher" label={type === 'book' ? 'Publisher' : 'Website name'} value={publisher} onChange={setPublisher} />
        )}
        {type === 'website' && <In id="cite-url" label="Page URL" value={url} onChange={setUrl} placeholder="https://example.com/page" />}
      </div>
      {type === 'journal' && (
        <div className="field-row">
          <In id="cite-journal" label="Journal name" value={journal} onChange={setJournal} />
          <In id="cite-volume" label="Volume" value={volume} onChange={setVolume} />
          <In id="cite-pages" label="Pages" value={pages} onChange={setPages} placeholder="12-25" />
        </div>
      )}
      <p className="muted">Basic APA and MLA reference list entries. Always check against your university guide.</p>
      <ErrorBox message={error} />
      <OutputArea id="cite-apa" label="APA" value={r?.apa ?? ''} rows={3} />
      <OutputArea id="cite-mla" label="MLA" value={r?.mla ?? ''} rows={3} />
      <Actions copyText={r ? `APA: ${r.apa}\nMLA: ${r.mla}` : ''}
        onReset={() => { setAuthors(''); setTitle(''); setYear(''); setPublisher(''); setUrl(''); setJournal(''); setVolume(''); setPages(''); }} />
    </div>
  );
}

/* ---------------- Calculators ---------------- */

export function TimeZoneConverter() {
  const [dateTime, setDateTime] = useState('');
  const [fromZone, setFromZone] = useState('Asia/Karachi');
  const [toZone, setToZone] = useState('Europe/London');
  const zones = typeof Intl !== 'undefined' && 'supportedValuesOf' in Intl
    ? (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone')
    : COMMON_TIME_ZONES;
  const [r, error] = attempt(() => (dateTime ? convertTimeZone({ dateTime, fromZone, toZone }) : null));
  const zoneSelect = (id: string, label: string, value: string, onChange: (v: string) => void) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {[...new Set([...COMMON_TIME_ZONES, ...zones])].map((zone) => (
          <option key={zone} value={zone}>{zone.replace(/_/g, ' ')}</option>
        ))}
      </select>
    </div>
  );
  return (
    <div className="tool">
      <In id="tz-datetime" label="Date and time" type="datetime-local" value={dateTime} onChange={setDateTime} />
      <div className="field-row">
        {zoneSelect('tz-from', 'From time zone', fromZone, setFromZone)}
        {zoneSelect('tz-to', 'To time zone', toZone, setToZone)}
      </div>
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" aria-label="Swap the two time zones"
          onClick={() => { setFromZone(toZone); setToZone(fromZone); }}>
          Swap zones
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Use the current date and time"
          onClick={() => {
            const now = new Date();
            const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
            setDateTime(local.toISOString().slice(0, 16));
          }}>
          Use now
        </button>
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['From', r.from], ['To', r.to], ['Difference', `${r.diffHours > 0 ? '+' : ''}${r.diffHours} hours`]]} />
        </>
      )}
      <Actions copyText={r ? `${r.from} (${fromZone}) = ${r.to} (${toZone})` : ''}
        onReset={() => { setDateTime(''); setFromZone('Asia/Karachi'); setToZone('Europe/London'); }} />
    </div>
  );
}

export function NumberBaseConverter() {
  const [value, setValue] = useState('');
  const [base, setBase] = useState('10');
  const [r, error] = attempt(() => (value.trim() ? numberBase(value, Number(base)) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <In id="base-value" label="Number" value={value} onChange={setValue} placeholder="255" />
        <div className="field">
          <label htmlFor="base-from">Written in</label>
          <select id="base-from" value={base} onChange={(e) => setBase(e.target.value)}>
            <option value="2">Binary (base 2)</option>
            <option value="8">Octal (base 8)</option>
            <option value="10">Decimal (base 10)</option>
            <option value="16">Hexadecimal (base 16)</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Binary', r.binary], ['Octal', r.octal], ['Decimal', r.decimal], ['Hexadecimal', r.hex]]} />}
      <Actions copyText={r ? `Binary ${r.binary}, Octal ${r.octal}, Decimal ${r.decimal}, Hex ${r.hex}` : ''}
        onReset={() => { setValue(''); setBase('10'); }} />
    </div>
  );
}

export function GstCalculator() {
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('18');
  const [mode, setMode] = useState('add');
  const [r, error] = attempt(() => (amount ? gstCalculator(amount, rate, mode) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <In id="gst-amount" label="Amount" type="number" value={amount} onChange={setAmount} placeholder="1000" />
        <In id="gst-rate" label="GST / sales tax rate (%)" type="number" value={rate} onChange={setRate} />
        <div className="field">
          <label htmlFor="gst-mode">Tax is</label>
          <select id="gst-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="add">Added on top of this amount</option>
            <option value="remove">Already included in this amount</option>
          </select>
        </div>
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Amount without tax', r.base], [`Tax (${r.rate}%)`, r.tax], ['Total with tax', r.total]]} />}
      <Actions copyText={r ? `Without tax ${r.base}, tax ${r.tax}, total ${r.total}` : ''}
        onReset={() => { setAmount(''); setRate('18'); setMode('add'); }} />
    </div>
  );
}

export function LoanCalculator() {
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('');
  const [years, setYears] = useState('');
  const [r, error] = attempt(() => (principal && rate && years ? loanCalculator(principal, rate, years) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <In id="loan-amount" label="Loan amount" type="number" value={principal} onChange={setPrincipal} placeholder="500000" />
        <In id="loan-rate" label="Yearly interest rate (%)" type="number" value={rate} onChange={setRate} placeholder="12" />
        <In id="loan-years" label="Term (years)" type="number" value={years} onChange={setYears} placeholder="5" />
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Monthly payment', r.monthly], ['Payments', r.months],
            ['Total interest', r.totalInterest], ['Total paid', r.totalPaid]]} />
          <ul className="palette-list" aria-label="Balance at the end of each year">
            {r.yearly.map((y) => <li key={y.year}><span className="file-name">End of year {y.year}</span><span className="muted">balance {y.balance}</span></li>)}
          </ul>
        </>
      )}
      <Actions copyText={r ? `Monthly ${r.monthly} for ${r.months} months, total interest ${r.totalInterest}` : ''}
        onReset={() => { setPrincipal(''); setRate(''); setYears(''); }} />
    </div>
  );
}

export function ScreenPpiCalculator() {
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [diagonal, setDiagonal] = useState('');
  const [r, error] = attempt(() => (width && height && diagonal ? screenPpi(width, height, diagonal) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <In id="ppi-width" label="Width (pixels)" type="number" value={width} onChange={setWidth} placeholder="1920" />
        <In id="ppi-height" label="Height (pixels)" type="number" value={height} onChange={setHeight} placeholder="1080" />
        <In id="ppi-size" label="Screen size (inches, diagonal)" type="number" value={diagonal} onChange={setDiagonal} placeholder="24" />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Pixels per inch', r.ppi], ['Megapixels', r.megapixels],
        ['Dot pitch (mm)', r.dotPitchMm], ['Aspect ratio', r.aspectRatio]]} />}
      <Actions copyText={r ? `${r.ppi} PPI` : ''} onReset={() => { setWidth(''); setHeight(''); setDiagonal(''); }} />
    </div>
  );
}

export function SocialMediaSizeChecker() {
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [r, error] = attempt(() => (width && height ? checkSocialSize(width, height) : null));
  return (
    <div className="tool">
      <div className="field-row">
        <In id="social-width" label="Image width (pixels)" type="number" value={width} onChange={setWidth} placeholder="1080" />
        <In id="social-height" label="Image height (pixels)" type="number" value={height} onChange={setHeight} placeholder="1350" />
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Aspect ratio', r.aspectRatio], ['Megapixels', r.megapixels]]} />
          <ul className="palette-list" aria-label="Closest platform sizes">
            {r.matches.map((m) => (
              <li key={m.name}>
                <span className="file-name">{m.name}</span>
                <span className="muted">{m.width} x {m.height}{m.exact ? ', exact match' : m.bigEnough ? ', your image is big enough' : ', your image is smaller'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Actions copyText={r ? `${r.width} x ${r.height}, aspect ${r.aspectRatio}` : ''}
        onReset={() => { setWidth(''); setHeight(''); }} />
    </div>
  );
}

/* ---------------- Voice tools (browser speech, honest support) ---------------- */

export function TextToSpeech() {
  const [text, setText] = useState('');
  const [rate, setRate] = useState('1');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceName, setVoiceName] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load);
      window.speechSynthesis.cancel();
    };
  }, [supported]);

  const speak = () => {
    setError('');
    try {
      const chunks = splitSpeechChunks(text);
      window.speechSynthesis.cancel();
      setSpeaking(true);
      chunks.forEach((chunk, i) => {
        const utterance = new SpeechSynthesisUtterance(chunk);
        utterance.rate = Number(rate);
        const voice = voices.find((v) => v.name === voiceName);
        if (voice) utterance.voice = voice;
        if (i === chunks.length - 1) utterance.onend = () => setSpeaking(false);
        utterance.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utterance);
      });
    } catch (e) {
      setSpeaking(false);
      setError(e instanceof Error ? e.message : 'Speech could not start.');
    }
  };

  if (!supported) {
    return <p className="tool-error" role="alert">This browser does not support text to speech. Try Chrome, Edge or Safari.</p>;
  }
  return (
    <div className="tool">
      <TextIn id="tts-input" label="Text to read aloud" value={text} onChange={setText}
        placeholder="Type or paste anything and hear it read by your device voice." rows={7} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="tts-voice">Voice</label>
          <select id="tts-voice" value={voiceName} onChange={(e) => setVoiceName(e.target.value)}>
            <option value="">Device default voice</option>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tts-rate">Speed</label>
          <select id="tts-rate" value={rate} onChange={(e) => setRate(e.target.value)}>
            <option value="0.75">Slow</option><option value="1">Normal</option>
            <option value="1.25">Fast</option><option value="1.5">Faster</option>
          </select>
        </div>
      </div>
      <p className="muted">Uses your device voices, so nothing is uploaded. Available voices depend on your device.</p>
      <ErrorBox message={error} />
      <div className="tool-actions">
        <button type="button" className="btn" aria-label="Read the text aloud" disabled={!text.trim()} onClick={speak}>
          {speaking ? 'Reading...' : 'Read aloud'}
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Stop reading"
          onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false); }}>
          Stop
        </button>
      </div>
      <Actions copyText={text} onReset={() => { setText(''); window.speechSynthesis.cancel(); setSpeaking(false); }} />
    </div>
  );
}

interface SpeechRecognitionLike {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void;
}

export function VoiceNotes() {
  const [text, setText] = useState('');
  const [lang, setLang] = useState('en-US');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const supported = typeof window !== 'undefined'
    && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => () => { recognitionRef.current?.stop(); }, []);

  const start = () => {
    setError('');
    const Ctor = (window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;
    if (!Ctor) { setError('This browser does not support voice typing. Try Chrome or Edge.'); return; }
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.onresult = (event) => {
      let added = '';
      for (let i = event.resultIndex || 0; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) added += `${event.results[i][0].transcript.trim()} `;
      }
      if (added) setText((prev) => (prev ? `${prev} ${added.trim()}` : added.trim()));
    };
    recognition.onerror = (event) => {
      setListening(false);
      setError(event.error === 'not-allowed'
        ? 'Microphone access was blocked. Allow it in your browser settings and try again.'
        : 'Voice typing stopped. Check your microphone and try again.');
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try { recognition.start(); setListening(true); }
    catch { setError('Voice typing could not start. Try again.'); }
  };

  if (!supported) {
    return (
      <div className="tool">
        <p className="tool-error" role="alert">This browser does not support voice typing. It works in Chrome and Edge, where speech recognition is built in.</p>
        <TextIn id="voice-notes-fallback" label="Your notes" value={text} onChange={setText}
          placeholder="You can still type notes here and copy or download them." rows={7} />
        <div className="tool-actions">
          <CopyButton text={text} />
          <DownloadText text={text} name="voice-notes.txt" label="Download your notes" />
        </div>
      </div>
    );
  }
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="voice-lang">Language</label>
        <select id="voice-lang" value={lang} onChange={(e) => setLang(e.target.value)}>
          <option value="en-US">English (US)</option>
          <option value="en-GB">English (UK)</option>
          <option value="ur-PK">Urdu (Pakistan)</option>
          <option value="hi-IN">Hindi (India)</option>
          <option value="ar-SA">Arabic</option>
        </select>
      </div>
      <p className="muted">Your browser turns speech into text. In Chrome this uses Google speech services, so audio may leave your device for recognition. The finished text stays here.</p>
      <ErrorBox message={error} />
      <div className="tool-actions">
        <button type="button" className="btn" aria-label="Start voice typing" disabled={listening} onClick={start}>
          {listening ? 'Listening...' : 'Start voice typing'}
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Stop voice typing" disabled={!listening}
          onClick={() => { recognitionRef.current?.stop(); setListening(false); }}>
          Stop
        </button>
      </div>
      <TextIn id="voice-notes-output" label="Your notes (edit freely)" value={text} onChange={setText}
        placeholder="Your spoken words will appear here." rows={8} />
      <div className="tool-actions">
        <CopyButton text={text} />
        <DownloadText text={text} name="voice-notes.txt" label="Download your notes" />
      </div>
      <Actions copyText="" onReset={() => setText('')} />
    </div>
  );
}

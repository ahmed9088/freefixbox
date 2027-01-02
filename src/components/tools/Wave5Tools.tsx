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

function TextIn({ id, label, value, onChange, placeholder, rows = 8, hint, code = false }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder: string;
  rows?: number; hint?: string; code?: boolean;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={value} placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined} spellCheck={!code}
        autoCapitalize={code ? 'off' : undefined} autoCorrect={code ? 'off' : undefined}
        onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="muted" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
function In({ id, label, value, onChange, placeholder, type = 'text', hint, min, step }: {
  id: string; label: string; value: string; onChange: (v: string) => void; placeholder?: string;
  type?: string; hint?: string; min?: string; step?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} inputMode={type === 'number' ? 'decimal' : undefined}
        min={min} step={step} aria-describedby={hint ? `${id}-hint` : undefined}
        value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="muted" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
function Sel({ id, label, value, onChange, options, hint }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  options: [string, string][]; hint?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
      {hint && <p className="muted" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}
function Check({ label, checked, onChange }: {
  label: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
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
  const [audience, setAudience] = useState('general');
  const [r, error] = attempt(() => (text.trim() ? readability(text, { audience }) : null));
  const summary = r ? `Flesch reading ease: ${r.flesch} (${r.level}). Grade level: ${r.grade}. ${r.words} words, ${r.sentences} sentences.` : '';
  return (
    <div className="tool">
      <TextIn id="readability-input" label="Your text" value={text} onChange={setText}
        placeholder="Paste an essay, article or web page text. At least 10 words." rows={9} />
      <Sel id="readability-audience" label="Who is it for?" value={audience} onChange={setAudience}
        options={[['general', 'General readers (grade 8 or below)'], ['blog', 'Blog readers (grade 7 or below)'],
          ['school', 'School students (grade 6 or below)'], ['academic', 'Academic readers (grade 12 or below)']]} />
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Reading ease', r.flesch], ['Grade level', r.grade], ['Words', r.words],
            ['Sentences', r.sentences], ['Words per sentence', r.wordsPerSentence], ['Complex words', `${r.complexWords} (${r.complexPercent}%)`],
            ['Long sentences (over 20 words)', r.longSentences], ['Reading time', `${r.readingMinutes} min`],
            ['Gunning Fog index', r.gunningFog], ['Paragraphs', r.paragraphs]]} />
          <p className="muted" aria-live="polite">
            {r.level}. {r.meetsTarget
              ? `This meets your target of grade ${r.targetGrade} or below.`
              : `This is above your target of grade ${r.targetGrade}. Shorter sentences and simpler words will lower it.`}
          </p>
        </>
      )}
      <Actions copyText={summary} onReset={() => { setText(''); setAudience('general'); }} />
    </div>
  );
}


export function KeywordDensityChecker() {
  const [text, setText] = useState('');
  const [phrase, setPhrase] = useState('');
  const [ngram, setNgram] = useState('1');
  const [hideCommon, setHideCommon] = useState(false);
  const [r, error] = attempt(() => (text.trim()
    ? keywordDensity(text, phrase, { ngram: Number(ngram), excludeStopWords: hideCommon }) : null));
  const reset = () => { setText(''); setPhrase(''); setNgram('1'); setHideCommon(false); };
  return (
    <div className="tool">
      <TextIn id="keyword-input" label="Your text" value={text} onChange={setText}
        placeholder="Paste the article or page text you want to check." rows={9} />
      <In id="keyword-phrase" label="Keyword or phrase to measure (optional)" value={phrase} onChange={setPhrase}
        placeholder="For example: free pdf tools" />
      <div className="field-row">
        <Sel id="keyword-ngram" label="Count" value={ngram} onChange={setNgram}
          options={[['1', 'Single words'], ['2', '2-word phrases'], ['3', '3-word phrases']]} />
      </div>
      <Check label="Hide common words like the, and, of" checked={hideCommon} onChange={setHideCommon} />
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Total words', r.totalWords], ['Unique words', r.uniqueWords],
            ...(r.phrase ? [['Phrase count', r.phrase.count], ['Phrase density', `${r.phrase.percent}%`]] as [string, string | number][] : [])]} />
          <ul className="palette-list" aria-label={r.ngram === 1 ? 'Most used words' : `Most used ${r.ngram}-word phrases`}>
            {r.top.map((w) => <li key={w.word}><span className="file-name">{w.word}</span><span className="muted">{w.count} times, {w.percent}%</span></li>)}
          </ul>
        </>
      )}
      <Actions copyText={r ? r.top.map((w) => `${w.word}: ${w.count} (${w.percent}%)`).join('\n') : ''} onReset={reset} />
    </div>
  );
}


export function HtmlToMarkdown() {
  const [html, setHtml] = useState('');
  const [linkStyle, setLinkStyle] = useState('inline');
  const [bullet, setBullet] = useState('-');
  const [keepImages, setKeepImages] = useState(true);
  const [r, error] = attempt(() => (html.trim() ? htmlToMarkdown(html, { linkStyle, bullet, keepImages }) : ''));
  const reset = () => { setHtml(''); setLinkStyle('inline'); setBullet('-'); setKeepImages(true); };
  return (
    <div className="tool">
      <TextIn id="html-md-input" label="HTML" value={html} onChange={setHtml} code
        placeholder="<h1>Title</h1><p>Some <strong>bold</strong> text and a <a href=&quot;https://example.com&quot;>link</a>.</p>" rows={8}
        hint="Headings, paragraphs, links, images, lists, tables, quotes and code are converted. Scripts and styles are removed." />
      <div className="field-row">
        <Sel id="html-md-links" label="Links" value={linkStyle} onChange={setLinkStyle}
          options={[['inline', 'Inline, like [text](url)'], ['reference', 'Reference list at the end'], ['strip', 'Text only, remove links']]} />
        <Sel id="html-md-bullet" label="List bullet" value={bullet} onChange={setBullet}
          options={[['-', 'Dash -'], ['*', 'Star *'], ['+', 'Plus +']]} />
      </div>
      <Check label="Keep images as Markdown" checked={keepImages} onChange={setKeepImages} />
      <ErrorBox message={error} />
      <OutputArea id="html-md-output" label="Markdown" value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="converted.md" label="Download the Markdown file" />
      </div>
      <Actions copyText="" onReset={reset} />
    </div>
  );
}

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
  const [mode, setMode] = useState('separate');
  const [lineBreak, setLineBreak] = useState('braille');
  const [r, error] = attempt(() => (text.trim() ? formatInstagramCaption(text, { mode, lineBreak }) : null));
  const reset = () => { setText(''); setMode('separate'); setLineBreak('braille'); };
  return (
    <div className="tool">
      <TextIn id="ig-caption-input" label="Your caption" value={text} onChange={setText}
        placeholder={'Write your caption with blank lines between paragraphs.\n\nPut hashtags on the last line.'} rows={8}
        hint="Instagram removes blank lines when you paste. This keeps the gaps, then you paste the result into Instagram." />
      <div className="field-row">
        <Sel id="ig-caption-hashtags" label="Hashtags" value={mode} onChange={setMode}
          options={[['separate', 'Move to their own block at the end'], ['keep', 'Leave where they are'], ['remove', 'Remove all hashtags']]} />
        <Sel id="ig-caption-breaks" label="Blank lines" value={lineBreak} onChange={setLineBreak}
          options={[['braille', 'Invisible blank (recommended)'], ['dot', 'A dot on its own line'], ['none', 'Plain blank lines']]} />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Characters', r.characters], ['Hashtags', r.hashtags], ['Mentions', r.mentions], ['Limit', '2,200 characters, 30 hashtags']]} />}
      {r?.overLimit && <p className="tool-error" role="alert">This caption is over Instagram&apos;s 2,200 character limit.</p>}
      {r?.overHashtagLimit && <p className="tool-error" role="alert">This caption has more than 30 hashtags, Instagram may not post it.</p>}
      <OutputArea id="ig-caption-output" label="Formatted caption, ready to paste" value={r?.text ?? ''} />
      <Actions copyText={r?.text ?? ''} onReset={reset} />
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
  const [keywordCase, setKeywordCase] = useState('upper');
  const [indent, setIndent] = useState('2');
  const [columnsPerLine, setColumnsPerLine] = useState(true);
  const [r, error] = attempt(() => (sql.trim()
    ? formatSql(sql, { keywordCase, indent: Number(indent), columnsPerLine }) : ''));
  const reset = () => { setSql(''); setKeywordCase('upper'); setIndent('2'); setColumnsPerLine(true); };
  return (
    <div className="tool">
      <TextIn id="sql-input" label="SQL query" value={sql} onChange={setSql} code
        placeholder="select id, name from users where city = 'Lahore' order by name limit 10" rows={6}
        hint="Main clauses go on their own lines. Quoted text is never changed." />
      <div className="field-row">
        <Sel id="sql-case" label="Keywords" value={keywordCase} onChange={setKeywordCase}
          options={[['upper', 'UPPERCASE'], ['lower', 'lowercase']]} />
        <Sel id="sql-indent" label="Indent" value={indent} onChange={setIndent}
          options={[['2', '2 spaces'], ['4', '4 spaces'], ['0', 'No indent']]} />
      </div>
      <Check label="One SELECT column per line" checked={columnsPerLine} onChange={setColumnsPerLine} />
      <ErrorBox message={error} />
      <OutputArea id="sql-output" label="Formatted SQL" value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="query.sql" label="Download the formatted SQL" />
      </div>
      <Actions copyText="" onReset={reset} />
    </div>
  );
}


export function XmlFormatter() {
  const [xml, setXml] = useState('');
  const [mode, setMode] = useState('2');
  const [r, error] = attempt(() => (xml.trim()
    ? formatXml(xml, mode === 'minify' ? { minify: true } : { indent: mode === 'tab' ? 'tab' : Number(mode) }) : ''));
  const reset = () => { setXml(''); setMode('2'); };
  return (
    <div className="tool">
      <TextIn id="xml-input" label="XML" value={xml} onChange={setXml} code
        placeholder="<root><item id=&quot;1&quot;>Hello</item></root>" rows={7}
        hint="Mismatched and unclosed tags are reported, so you can fix them." />
      <Sel id="xml-mode" label="Output" value={mode} onChange={setMode}
        options={[['2', 'Pretty, 2-space indent'], ['4', 'Pretty, 4-space indent'], ['tab', 'Pretty, tab indent'], ['minify', 'Minified, one line']]} />
      <ErrorBox message={error} />
      <OutputArea id="xml-output" label={mode === 'minify' ? 'Minified XML' : 'Formatted XML'} value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="formatted.xml" label="Download the XML" />
      </div>
      <Actions copyText="" onReset={reset} />
    </div>
  );
}


export function YamlToJson() {
  const [yaml, setYaml] = useState('');
  const [indent, setIndent] = useState('2');
  const [sortKeys, setSortKeys] = useState(false);
  const [r, error] = attempt(() => (yaml.trim()
    ? yamlToJson(yaml, { indent: indent === 'compact' ? 'compact' : Number(indent), sortKeys }) : ''));
  const reset = () => { setYaml(''); setIndent('2'); setSortKeys(false); };
  return (
    <div className="tool">
      <TextIn id="yaml-input" label="YAML" value={yaml} onChange={setYaml} code
        placeholder={'name: FreeFixBox\nfree: true\ntools:\n  - pdf\n  - image'} rows={9}
        hint="Maps, lists, nested values and simple flow values work. Anchors, aliases, tags and multiple documents are not supported and will say so." />
      <Sel id="yaml-indent" label="JSON output" value={indent} onChange={setIndent}
        options={[['2', 'Pretty, 2-space indent'], ['4', 'Pretty, 4-space indent'], ['compact', 'Compact, one line']]} />
      <Check label="Sort keys alphabetically" checked={sortKeys} onChange={setSortKeys} />
      <ErrorBox message={error} />
      <OutputArea id="yaml-output" label="JSON" value={r ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r ?? ''} />
        <DownloadText text={r ?? ''} name="converted.json" label="Download the JSON file" />
      </div>
      <Actions copyText="" onReset={reset} />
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
  const [comments, setComments] = useState('none');
  const [removeDebugger, setRemoveDebugger] = useState(false);
  const [r, error] = attempt(() => (js.trim() ? minifyJs(js, { comments, removeDebugger }) : null));
  const reset = () => { setJs(''); setComments('none'); setRemoveDebugger(false); };
  return (
    <div className="tool">
      <TextIn id="js-input" label="JavaScript" value={js} onChange={setJs} code
        placeholder={'// greeting\nconst name = "Ahmed";\nconsole.log("Hello " + name);'} rows={8}
        hint="Removes comments and extra spaces, keeps strings and regular expressions untouched. Names are not renamed, so the code stays readable and safe. Test before production." />
      <Sel id="js-comments" label="Comments" value={comments} onChange={setComments}
        options={[['none', 'Remove all comments'], ['license', 'Keep licence and copyright comments'],
          ['all', 'Keep all comments, moved to the top']]} />
      <Check label="Remove debugger statements" checked={removeDebugger} onChange={setRemoveDebugger} />
      <ErrorBox message={error} />
      {r && <Stats items={[['Original', `${r.originalBytes} bytes`], ['Minified', `${r.minifiedBytes} bytes`], ['Saved', `${r.savingPercent}%`]]} />}
      <OutputArea id="js-output" label="Minified JavaScript" value={r?.js ?? ''} rows={5} />
      <div className="tool-actions">
        <CopyButton text={r?.js ?? ''} />
        <DownloadText text={r?.js ?? ''} name="script.min.js" label="Download the minified JavaScript" />
      </div>
      <Actions copyText="" onReset={reset} />
    </div>
  );
}


export function SitemapGenerator() {
  const [baseUrl, setBaseUrl] = useState('');
  const [paths, setPaths] = useState('/tools/\n/about/\n/contact/');
  const [changefreq, setChangefreq] = useState('');
  const [priority, setPriority] = useState('');
  const [lastmod, setLastmod] = useState('');
  const [includeHome, setIncludeHome] = useState(true);
  const [r, error] = attempt(() => (baseUrl.trim()
    ? sitemapXml({ baseUrl, paths, changefreq, priority, lastmod, includeHome }) : null));
  const reset = () => {
    setBaseUrl(''); setPaths(''); setChangefreq(''); setPriority(''); setLastmod(''); setIncludeHome(true);
  };
  return (
    <div className="tool">
      <In id="sitemap-base" label="Website address" value={baseUrl} onChange={setBaseUrl} placeholder="https://yourwebsite.com"
        hint="If your site lives in a subfolder, include it, like https://yourwebsite.com/blog. Relative paths then sit under that folder." />
      <TextIn id="sitemap-paths" label="Page paths, one per line" value={paths} onChange={setPaths} code
        placeholder={'/tools/\n/about/'} rows={6}
        hint="Paths or full URLs on the same website. Duplicates are removed." />
      <div className="field-row">
        <Sel id="sitemap-changefreq" label="Change frequency (optional)" value={changefreq} onChange={setChangefreq}
          options={[['', 'Do not add'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']]} />
        <In id="sitemap-priority" label="Priority 0.0 to 1.0 (optional)" type="number" min="0" step="0.1"
          value={priority} onChange={setPriority} placeholder="0.8" />
        <In id="sitemap-lastmod" label="Last modified (optional)" type="date" value={lastmod} onChange={setLastmod} />
      </div>
      <Check label="Include the home page" checked={includeHome} onChange={setIncludeHome} />
      <ErrorBox message={error} />
      {r && <p className="muted" aria-live="polite">{r.count} URLs in the sitemap. Save it as sitemap.xml in your site root.</p>}
      <OutputArea id="sitemap-output" label="sitemap.xml" value={r?.xml ?? ''} />
      <div className="tool-actions">
        <CopyButton text={r?.xml ?? ''} />
        <DownloadText text={r?.xml ?? ''} name="sitemap.xml" label="Download sitemap.xml" />
      </div>
      <Actions copyText="" onReset={reset} />
    </div>
  );
}


export function HtaccessGenerator() {
  const [https, setHttps] = useState(true);
  const [wwwMode, setWwwMode] = useState('none');
  const [gzip, setGzip] = useState(true);
  const [cache, setCache] = useState(true);
  const [denyListing, setDenyListing] = useState(true);
  const [securityHeaders, setSecurityHeaders] = useState(false);
  const [protectFiles, setProtectFiles] = useState(false);
  const [errorDocument, setErrorDocument] = useState('');
  const [text, error] = attempt(() => htaccessFile({
    forceHttps: https, wwwMode, gzip, cache, denyListing,
    securityHeaders, protectSensitiveFiles: protectFiles, errorDocument,
  }));
  const reset = () => {
    setHttps(true); setWwwMode('none'); setGzip(true); setCache(true); setDenyListing(true);
    setSecurityHeaders(false); setProtectFiles(false); setErrorDocument('');
  };
  return (
    <div className="tool">
      <Check label="Force HTTPS" checked={https} onChange={setHttps} />
      <Sel id="htaccess-www" label="Domain style" value={wwwMode} onChange={setWwwMode}
        options={[['none', 'Leave as it is'], ['www', 'Always use www'], ['nonwww', 'Never use www']]} />
      <Check label="Compress text files (gzip)" checked={gzip} onChange={setGzip} />
      <Check label="Browser caching for images, CSS and JavaScript" checked={cache} onChange={setCache} />
      <Check label="Hide directory listings" checked={denyListing} onChange={setDenyListing} />
      <Check label="Security headers" checked={securityHeaders} onChange={setSecurityHeaders} />
      <Check label="Block access to .env and package files" checked={protectFiles} onChange={setProtectFiles} />
      <In id="htaccess-404" label="Custom 404 page path (optional)" value={errorDocument} onChange={setErrorDocument}
        placeholder="/404.html" hint="For Apache hosting only. Test on a staging copy first, a wrong rule can take a site offline." />
      <ErrorBox message={error} />
      <OutputArea id="htaccess-output" label=".htaccess file" value={text ?? ''} rows={12} />
      <div className="tool-actions">
        <CopyButton text={text ?? ''} />
        <DownloadText text={text ?? ''} name=".htaccess" label="Download the .htaccess file" />
      </div>
      <Actions copyText="" onReset={reset} />
    </div>
  );
}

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
  const blank = (n: number): GradeRow[] => Array.from({ length: n }, (_, i) => (
    { name: `Subject ${i + 1}`, score: '', weight: '1' }));
  const [rows, setRows] = useState<GradeRow[]>(blank(3));
  const [mode, setMode] = useState('weighted');
  const [target, setTarget] = useState('');
  const update = (i: number, key: keyof GradeRow, value: string) =>
    setRows((rs) => rs.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)));
  const [r, error] = attempt(() => (rows.some((row) => row.score.trim())
    ? gradeCalculator(rows, { mode, target }) : null));
  const reset = () => { setRows(blank(3)); setMode('weighted'); setTarget(''); };
  return (
    <div className="tool">
      <div className="field-row">
        <Sel id="grade-mode" label="Average" value={mode} onChange={setMode}
          options={[['weighted', 'Weighted by credit hours'], ['simple', 'Simple, every subject equal']]} />
        <In id="grade-target" label="Target overall % (optional)" type="number" min="0" step="any"
          value={target} onChange={setTarget} placeholder="80" />
      </div>
      {rows.map((row, i) => (
        <fieldset key={i} className="field">
          <legend>{row.name.trim() || `Subject ${i + 1}`}</legend>
          <div className="field-row">
            <In id={`grade-name-${i}`} label={`Subject ${i + 1} name`} value={row.name} onChange={(v) => update(i, 'name', v)} />
            <In id={`grade-score-${i}`} label="Score (%)" type="number" min="0" step="any" value={row.score} onChange={(v) => update(i, 'score', v)} placeholder="80" />
            {mode === 'weighted' && (
              <In id={`grade-weight-${i}`} label="Weight (credit hours)" type="number" min="0" step="any" value={row.weight} onChange={(v) => update(i, 'weight', v)} />
            )}
          </div>
          <button type="button" className="btn btn-ghost btn-small"
            aria-label={`Remove ${row.name.trim() || `subject ${i + 1}`}`} disabled={rows.length <= 1}
            onClick={() => setRows((rs) => rs.filter((_, idx) => idx !== i))}>
            Remove this subject
          </button>
        </fieldset>
      ))}
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" aria-label="Add another subject"
          onClick={() => setRows((rs) => [...rs, { name: `Subject ${rs.length + 1}`, score: '', weight: '1' }])}>
          Add subject
        </button>
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['Overall', `${r.percent}%`], ['Grade', r.grade],
            ...(mode === 'weighted' ? [['Total weight', r.totalWeight]] as [string, string | number][] : []),
            ...(r.target !== null ? [['Target', `${r.target}% (${r.meetsTarget ? 'met' : `${Math.abs(r.gap ?? 0)} points short`})`]] as [string, string | number][] : [])]} />
          <ul className="palette-list" aria-label="Grade for each subject">
            {r.subjects.map((subject, i) => (
              <li key={`${subject.name}-${i}`}><span className="file-name">{subject.name}</span>
                <span className="muted">{subject.score}% , grade {subject.grade}</span></li>
            ))}
          </ul>
        </>
      )}
      <Actions copyText={r ? `Overall grade: ${r.percent}% (${r.grade})` : ''} onReset={reset} />
    </div>
  );
}


export function CitationGenerator() {
  const [type, setType] = useState('book');
  const [style, setStyle] = useState('both');
  const [authors, setAuthors] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');
  const [publisher, setPublisher] = useState('');
  const [url, setUrl] = useState('');
  const [journal, setJournal] = useState('');
  const [volume, setVolume] = useState('');
  const [issue, setIssue] = useState('');
  const [pages, setPages] = useState('');
  const [doi, setDoi] = useState('');
  const ready = authors.trim() && title.trim();
  const [r, error] = attempt(() => (ready
    ? citation({ type, authors, title, year, publisher, url, journal, volume, issue, pages, doi }) : null));
  const reset = () => {
    setAuthors(''); setTitle(''); setYear(''); setPublisher(''); setUrl('');
    setJournal(''); setVolume(''); setIssue(''); setPages(''); setDoi(''); setStyle('both');
  };
  const copyText = !r ? '' : style === 'apa' ? r.apa : style === 'mla' ? r.mla : `APA: ${r.apa}\nMLA: ${r.mla}`;
  return (
    <div className="tool">
      <div className="field-row">
        <Sel id="cite-type" label="Source type" value={type} onChange={setType}
          options={[['book', 'Book'], ['journal', 'Journal article'], ['website', 'Website']]} />
        <Sel id="cite-style" label="Style" value={style} onChange={setStyle}
          options={[['both', 'APA and MLA'], ['apa', 'APA only'], ['mla', 'MLA only']]} />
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
        <>
          <div className="field-row">
            <In id="cite-journal" label="Journal name" value={journal} onChange={setJournal} />
            <In id="cite-volume" label="Volume" value={volume} onChange={setVolume} />
            <In id="cite-issue" label="Issue (optional)" value={issue} onChange={setIssue} />
            <In id="cite-pages" label="Pages" value={pages} onChange={setPages} placeholder="12-25" />
          </div>
          <In id="cite-doi" label="DOI (optional)" value={doi} onChange={setDoi} placeholder="10.1000/xyz123" />
        </>
      )}
      <p className="muted">Basic APA and MLA reference list entries. Always check against your university guide.</p>
      <ErrorBox message={error} />
      {style !== 'mla' && <OutputArea id="cite-apa" label="APA" value={r?.apa ?? ''} rows={3} />}
      {style !== 'apa' && <OutputArea id="cite-mla" label="MLA" value={r?.mla ?? ''} rows={3} />}
      <Actions copyText={copyText} onReset={reset} />
    </div>
  );
}


export function TimeZoneConverter() {
  const [dateTime, setDateTime] = useState('');
  const [fromZone, setFromZone] = useState('Asia/Karachi');
  const [toZone, setToZone] = useState('Europe/London');
  const [clock, setClock] = useState('12');
  const zones = typeof Intl !== 'undefined' && 'supportedValuesOf' in Intl
    ? (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone')
    : COMMON_TIME_ZONES;
  const [r, error] = attempt(() => (dateTime
    ? convertTimeZone({ dateTime, fromZone, toZone, hour12: clock === '12' }) : null));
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
  const reset = () => { setDateTime(''); setFromZone('Asia/Karachi'); setToZone('Europe/London'); setClock('12'); };
  return (
    <div className="tool">
      <div className="field-row">
        <In id="tz-datetime" label="Date and time" type="datetime-local" value={dateTime} onChange={setDateTime} />
        <Sel id="tz-clock" label="Clock" value={clock} onChange={setClock}
          options={[['12', '12-hour, like 4:00 pm'], ['24', '24-hour, like 16:00']]} />
      </div>
      <div className="field-row">
        {zoneSelect('tz-from', 'From time zone', fromZone, setFromZone)}
        {zoneSelect('tz-to', 'To time zone', toZone, setToZone)}
      </div>
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" aria-label="Swap the two time zones"
          onClick={() => { setFromZone(toZone); setToZone(fromZone); }}>
          Swap zones
        </button>
        <button type="button" className="btn btn-ghost" aria-label="Use the current date and time in the from time zone"
          onClick={() => {
            const parts = new Intl.DateTimeFormat('en-CA', {
              timeZone: fromZone, year: 'numeric', month: '2-digit', day: '2-digit',
              hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
            }).formatToParts(new Date());
            const get = (t: string) => parts.find((part) => part.type === t)?.value ?? '00';
            setDateTime(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`);
          }}>
          Use now
        </button>
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[['From', `${r.from} (${r.fromOffset})`], ['To', `${r.to} (${r.toOffset})`],
            ['Difference', `${r.diffHours > 0 ? '+' : ''}${r.diffHours} hours`], ['UTC', r.iso]]} />
          {r.warning && <p className="muted" aria-live="polite">{r.warning}</p>}
        </>
      )}
      <Actions copyText={r ? `${r.from} (${fromZone}) = ${r.to} (${toZone})` : ''} onReset={reset} />
    </div>
  );
}


export function NumberBaseConverter() {
  const [value, setValue] = useState('');
  const [base, setBase] = useState('10');
  const [group, setGroup] = useState(false);
  const [r, error] = attempt(() => (value.trim() ? numberBase(value, Number(base), { group }) : null));
  const baseOptions: [string, string][] = [
    ['2', 'Binary (base 2)'], ['8', 'Octal (base 8)'], ['10', 'Decimal (base 10)'], ['16', 'Hexadecimal (base 16)'],
    ...Array.from({ length: 35 }, (_, i) => i + 2)
      .filter((b) => ![2, 8, 10, 16].includes(b))
      .map((b): [string, string] => [String(b), `Base ${b}`]),
  ];
  const reset = () => { setValue(''); setBase('10'); setGroup(false); };
  return (
    <div className="tool">
      <div className="field-row">
        <In id="base-value" label="Number" value={value} onChange={setValue} placeholder="255"
          hint="Negative numbers and fractions like FF.8 work too. Fraction results are rounded to 12 digits." />
        <Sel id="base-from" label="Written in" value={base} onChange={setBase} options={baseOptions} />
      </div>
      <Check label="Group digits for readability" checked={group} onChange={setGroup} />
      <ErrorBox message={error} />
      {r && <Stats items={[['Binary', r.binary], ['Octal', r.octal], ['Decimal', r.decimal], ['Hexadecimal', r.hex]]} />}
      <Actions copyText={r ? `Binary ${r.binary}, Octal ${r.octal}, Decimal ${r.decimal}, Hex ${r.hex}` : ''} onReset={reset} />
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
  const [term, setTerm] = useState('');
  const [termUnit, setTermUnit] = useState('years');
  const [frequency, setFrequency] = useState('monthly');
  const [extra, setExtra] = useState('');
  const years = termUnit === 'months' ? String(Number(term) / 12) : term;
  const [r, error] = attempt(() => (principal && rate && term
    ? loanCalculator(principal, rate, years, { frequency, extraPayment: extra || 0 }) : null));
  const reset = () => {
    setPrincipal(''); setRate(''); setTerm(''); setTermUnit('years'); setFrequency('monthly'); setExtra('');
  };
  const paymentLabel = frequency === 'weekly' ? 'Weekly payment'
    : frequency === 'biweekly' ? 'Payment every 2 weeks' : 'Monthly payment';
  return (
    <div className="tool">
      <div className="field-row">
        <In id="loan-amount" label="Loan amount" type="number" min="0" step="any" value={principal} onChange={setPrincipal} placeholder="500000" />
        <In id="loan-rate" label="Yearly interest rate (%)" type="number" min="0" step="any" value={rate} onChange={setRate} placeholder="12" />
        <In id="loan-term" label="Term" type="number" min="0" step="any" value={term} onChange={setTerm} placeholder="5" />
        <Sel id="loan-term-unit" label="Term unit" value={termUnit} onChange={setTermUnit}
          options={[['years', 'Years'], ['months', 'Months']]} />
      </div>
      <div className="field-row">
        <Sel id="loan-frequency" label="Payments" value={frequency} onChange={setFrequency}
          options={[['monthly', 'Monthly'], ['biweekly', 'Every 2 weeks'], ['weekly', 'Weekly']]} />
        <In id="loan-extra" label="Extra payment each time (optional)" type="number" min="0" step="any"
          value={extra} onChange={setExtra} placeholder="0"
          hint="Extra payments finish the loan sooner and cut total interest." />
      </div>
      <ErrorBox message={error} />
      {r && (
        <>
          <Stats items={[[paymentLabel, r.payment], ['Payments', r.payments === r.scheduledPayments
            ? r.payments : `${r.payments} of ${r.scheduledPayments} scheduled`],
            ['Total interest', r.totalInterest], ['Total paid', r.totalPaid]]} />
          <ul className="palette-list" aria-label="Balance at the end of each year">
            {r.yearly.map((y) => <li key={y.year}><span className="file-name">End of year {y.year}</span><span className="muted">balance {y.balance}</span></li>)}
          </ul>
        </>
      )}
      <Actions copyText={r ? `${paymentLabel} ${r.payment} for ${r.payments} payments, total interest ${r.totalInterest}` : ''} onReset={reset} />
    </div>
  );
}


export function ScreenPpiCalculator() {
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [diagonal, setDiagonal] = useState('');
  const [unit, setUnit] = useState('in');
  const [preset, setPreset] = useState('');
  const [r, error] = attempt(() => (width && height && diagonal
    ? screenPpi(width, height, diagonal, { unit }) : null));
  const reset = () => { setWidth(''); setHeight(''); setDiagonal(''); setUnit('in'); setPreset(''); };
  return (
    <div className="tool">
      <Sel id="ppi-preset" label="Common resolution (optional)" value={preset}
        onChange={(v) => {
          setPreset(v);
          if (v) { const [w, h] = v.split('x'); setWidth(w); setHeight(h); }
        }}
        options={[['', 'Type my own below'], ['1920x1080', 'Full HD 1920 x 1080'], ['2560x1440', 'QHD 2560 x 1440'],
          ['3840x2160', '4K 3840 x 2160'], ['1366x768', 'HD laptop 1366 x 768'], ['1080x2400', 'Phone 1080 x 2400']]} />
      <div className="field-row">
        <In id="ppi-width" label="Width (pixels)" type="number" min="0" step="1" value={width} onChange={(v) => { setWidth(v); setPreset(''); }} placeholder="1920" />
        <In id="ppi-height" label="Height (pixels)" type="number" min="0" step="1" value={height} onChange={(v) => { setHeight(v); setPreset(''); }} placeholder="1080" />
        <In id="ppi-size" label="Screen size (diagonal)" type="number" min="0" step="any" value={diagonal} onChange={setDiagonal} placeholder="24" />
        <Sel id="ppi-unit" label="Size unit" value={unit} onChange={setUnit}
          options={[['in', 'Inches'], ['cm', 'Centimetres']]} />
      </div>
      <ErrorBox message={error} />
      {r && <Stats items={[['Pixels per inch', r.ppi], ['Megapixels', r.megapixels],
        ['Dot pitch (mm)', r.dotPitchMm], ['Aspect ratio', r.aspectRatioText],
        ['Physical size', `${r.widthCm} x ${r.heightCm} cm`]]} />}
      <Actions copyText={r ? `${r.ppi} PPI, ${r.aspectRatioText}, ${r.widthCm} x ${r.heightCm} cm` : ''} onReset={reset} />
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
        placeholder="Type or paste anything and hear it read aloud." rows={7} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="tts-voice">Voice</label>
          <select id="tts-voice" value={voiceName} onChange={(e) => setVoiceName(e.target.value)}>
            <option value="">Device default voice</option>
            {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang}){v.localService ? '' : ' (online voice)'}</option>)}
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
      <p className="muted">Voices come from your browser. A device voice reads on your device; a voice marked online is provided by your browser maker, so text read with it may be sent to that provider.</p>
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
      <p className="muted">Your browser turns speech into text. In Chrome this uses Google speech services, and other browsers may use their own provider, so audio may leave your device for recognition. The finished text stays here.</p>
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

'use client';
import { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  EMOJI_CATEGORIES, GRADIENT_DIRECTIONS, HARMONY_TYPES, SOCIAL_SIZE_CATALOG, UTM_PRESETS,
  buildUtm, captionOptions, checkSocialSizeV2, generateHashtags, gradientExport, gradientValue,
  harmonyPalette, paletteExport, qrPayload, randomGradient, searchEmojisV2, usernameStyles, youtubeTitleOptions,
} from '@/lib/creatorLogic';
import { wifiQrPayload } from '@/lib/wave4Logic';
import type { Preset } from './ImageTools';
import { Actions, CopyButton, ErrorBox, OutputArea, attempt } from './shared';

function downloadText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export function HashtagGenerator() {
  const [text, setText] = useState('');
  const [count, setCount] = useState('15');
  const [style, setStyle] = useState('lower');
  const [separator, setSeparator] = useState('space');
  const [generic, setGeneric] = useState(false);
  const [result, error] = attempt(() => (text.trim()
    ? generateHashtags(text, { count: Number(count) || 15, style, separator, generic }) : null));
  const output = result?.text ?? '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="hash-input">Your topic or caption keywords</label>
        <textarea id="hash-input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="free pdf tools for students in pakistan" />
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="hash-count">How many (1 to 30)</label>
          <input id="hash-count" type="number" min="1" max="30" value={count} onChange={(e) => setCount(e.target.value)} /></div>
        <div className="field"><label htmlFor="hash-style">Style</label>
          <select id="hash-style" value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="lower">lowercase</option><option value="camel">CamelCase (easier to read)</option>
            <option value="upper">UPPERCASE</option>
          </select></div>
        <div className="field"><label htmlFor="hash-separator">Separator</label>
          <select id="hash-separator" value={separator} onChange={(e) => setSeparator(e.target.value)}>
            <option value="space">Spaces</option><option value="lines">One per line</option><option value="comma">Commas</option>
          </select></div>
      </div>
      <label className="check"><input type="checkbox" checked={generic} onChange={(e) => setGeneric(e.target.checked)} /> Add broad reach tags like #viral and #explore</label>
      {result && <p className="muted" aria-live="polite">{result.tags.length} hashtags, ready to paste. Instagram allows up to 30 per post.</p>}
      <ErrorBox message={error} />
      <OutputArea id="hash-output" label="Hashtags" value={output} rows={4} />
      <Actions copyText={output} onReset={() => { setText(''); setCount('15'); setStyle('lower'); setSeparator('space'); setGeneric(false); }} />
    </div>
  );
}

export function YoutubeTitleGenerator() {
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('mixed');
  const [count, setCount] = useState('10');
  const [result, error] = attempt(() => (topic.trim()
    ? youtubeTitleOptions(topic, { style, count: Number(count) || 10 }) : null));
  const output = result ? result.join('\n') : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="yt-input">What is your video about?</label>
        <input id="yt-input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. compress a photo to 50KB" />
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="yt-style">Title style</label>
          <select id="yt-style" value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="mixed">Mixed styles</option><option value="howto">How to</option>
            <option value="listicle">Numbered list</option><option value="curiosity">Curiosity</option>
            <option value="tutorial">Tutorial</option>
          </select></div>
        <div className="field"><label htmlFor="yt-count">How many titles</label>
          <input id="yt-count" type="number" min="1" max="16" value={count} onChange={(e) => setCount(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      {result && (
        <ul className="palette-list" aria-label="Title ideas with copy buttons">
          {result.map((title) => (
            <li key={title}><span>{title} <span className="muted">({title.length} characters)</span></span>
              <CopyButton text={title} label={`Copy title: ${title}`} /></li>
          ))}
        </ul>
      )}
      <OutputArea id="yt-output" label="All title ideas" value={output} rows={6} />
      <Actions copyText={output} onReset={() => { setTopic(''); setStyle('mixed'); setCount('10'); }} />
    </div>
  );
}

/**
 * QR preview rendered synchronously as SVG from the module matrix, so the
 * code and the Download button are on screen on first load, including in
 * the static HTML. The PNG is generated on click at the chosen size.
 */
function QrPreview({ value, size, fileName, alt, emptyText, color='#0b2a4a', bg='#ffffff', logo='' }: {
  value: string; size: string; fileName: string; alt: string; emptyText: string; color?: string; bg?: string; logo?: string;
}) {
  const qr = useMemo(() => {
    if (!value) return null;
    try {
      const created = QRCode.create(value, { errorCorrectionLevel: logo ? 'H' : 'M' });
      const { size: modules, data } = created.modules;
      let path = '';
      for (let y = 0; y < modules; y += 1) {
        let x = 0;
        while (x < modules) {
          if (!data[y * modules + x]) { x += 1; continue; }
          let run = 1;
          while (x + run < modules && data[y * modules + x + run]) run += 1;
          path += `M${x} ${y}h${run}v1h-${run}z`;
          x += run;
        }
      }
      return { modules, path };
    } catch {
      return 'too-long' as const;
    }
  }, [value, logo]);

  const download = async () => {
    let url = await QRCode.toDataURL(value, { width: Number(size), margin: 4, errorCorrectionLevel: logo ? 'H' : 'M', color:{dark:color,light:bg} }); if(logo){const img=new Image();await new Promise(r=>{img.onload=r;img.src=url;});const c=document.createElement('canvas');c.width=c.height=Number(size);const x=c.getContext('2d')!;x.drawImage(img,0,0);const li=new Image();await new Promise(r=>{li.onload=r;li.src=logo;});const s=Number(size)*0.2;x.fillStyle=bg;x.fillRect((Number(size)-s)/2,(Number(size)-s)/2,s,s);x.drawImage(li,(Number(size)-s)/2,(Number(size)-s)/2,s,s);url=c.toDataURL('image/png');}
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
  };

  if (qr === 'too-long') {
    return <ErrorBox message="That text is too long for one QR code. Shorten it and try again." />;
  }
  return (
    <div className="qr-block">
      {qr ? (
        <svg
          className="qr-preview"
          viewBox={`-4 -4 ${qr.modules + 8} ${qr.modules + 8}`}
          width={220}
          height={220}
          role="img"
          aria-label={alt}
        >
          <rect x={-4} y={-4} width={qr.modules + 8} height={qr.modules + 8} fill={bg} />
          <path d={qr.path} fill={color} />{logo&&<image href={logo} x={qr.modules*0.4} y={qr.modules*0.4} width={qr.modules*0.2} height={qr.modules*0.2} preserveAspectRatio="xMidYMid slice"/>}
        </svg>
      ) : (
        <div className="qr-preview qr-empty" aria-live="polite">{emptyText}</div>
      )}
      <div className="tool-actions">
        <button
          type="button"
          className="btn"
          disabled={!qr}
          aria-label="Download the QR code as a PNG image"
          onClick={() => { void download(); }}
        >
          Download PNG
        </button>
      </div>
    </div>
  );
}

export function QrCodeGenerator({ preset }: { preset?: Preset }) {
  const [mode,setMode]=useState(preset?.mode==='whatsapp'?'whatsapp':'url');
  const [text,setText]=useState('');
  const [phone,setPhone]=useState(''); const [message,setMessage]=useState('');
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [subject,setSubject]=useState('');
  const [ssid,setSsid]=useState(''); const [password,setPassword]=useState(''); const [security,setSecurity]=useState('WPA'); const [hidden,setHidden]=useState(false);
  const [lat,setLat]=useState(''); const [lng,setLng]=useState('');
  const [size,setSize]=useState('1024'); const [color,setColor]=useState('#0b2a4a'); const [bg,setBg]=useState('#ffffff');
  const [logo,setLogo]=useState(''); const [decoded,setDecoded]=useState(''); const [decodeError,setDecodeError]=useState('');
  let qrValue=''; let qrError='';
  try{
    qrValue=qrPayload(mode,{text,phone,message,email,subject,ssid,password,security,hidden,lat,lng,name});
  }catch(e){qrValue=''; qrError=e instanceof Error?e.message:'Check the details above.';}
  const onLogo=(f?:File)=>{if(!f)return;const r=new FileReader();r.onload=()=>setLogo(String(r.result));r.readAsDataURL(f);};
  const decode=async(f?:File)=>{if(!f)return;setDecodeError('');try{const BD=(window as any).BarcodeDetector;if(!BD)throw new Error('QR scanning from an image is not supported in this browser. Try Chrome or Edge.');const bmp=await createImageBitmap(f);const codes=await new BD({formats:['qr_code']}).detect(bmp);if(!codes.length)throw new Error('No QR code was found in that image.');setDecoded(codes[0].rawValue);}catch(e){setDecodeError(e instanceof Error?e.message:'Could not read that QR code.');}};
  const downloadSvg=async()=>{const svg=await QRCode.toString(qrValue,{type:'svg',margin:4,color:{dark:color,light:bg},errorCorrectionLevel:logo?'H':'M'});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));a.download='freefixbox-qr.svg';a.click();};
  return <div className="tool">
    <div className="field"><label htmlFor="qr-mode">QR code type</label><select id="qr-mode" value={mode} onChange={e=>setMode(e.target.value)}>
      <option value="url">Website link</option><option value="text">Plain text</option><option value="wifi">Wi-Fi</option><option value="whatsapp">WhatsApp chat</option><option value="vcard">Contact card</option><option value="email">Email</option><option value="sms">SMS</option><option value="phone">Phone call</option><option value="location">Map location</option><option value="image">Image link</option>
    </select><span className="muted">One tool for every QR job. The code holds the details directly and never expires.</span></div>
    {(mode==='url'||mode==='text'||mode==='image'||mode==='vcard')&&<div className="field"><label htmlFor="qr-text">{mode==='image'?'Image link':mode==='vcard'?'Website (optional)':'Link or text'}</label><textarea id="qr-text" rows={3} value={text} onChange={e=>setText(e.target.value)} placeholder={mode==='image'?'Paste a public image link. A photo itself cannot fit inside a QR code.':'https://example.com'}/></div>}
    {mode==='wifi'&&<><div className="field"><label htmlFor="qr-ssid">Wi-Fi network name</label><input id="qr-ssid" value={ssid} onChange={e=>setSsid(e.target.value)}/></div><div className="field"><label htmlFor="qr-wifi-security">Security type</label><select id="qr-wifi-security" value={security} onChange={e=>setSecurity(e.target.value)}><option value="WPA">WPA / WPA2 / WPA3 (most networks)</option><option value="WEP">WEP (old routers)</option><option value="nopass">No password (open network)</option></select></div>{security!=='nopass'&&<div className="field"><label htmlFor="qr-wifi-password">Wi-Fi password</label><input id="qr-wifi-password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="off"/></div>}<label className="check"><input type="checkbox" checked={hidden} onChange={e=>setHidden(e.target.checked)}/> Hidden network</label></>}
    {(mode==='whatsapp'||mode==='sms'||mode==='phone'||mode==='vcard')&&<div className="field"><label htmlFor="qr-phone">Phone number with country code</label><input id="qr-phone" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+92 300 1234567"/></div>}
    {(mode==='whatsapp'||mode==='sms'||mode==='email')&&<div className="field"><label htmlFor="qr-message">Message</label><textarea id="qr-message" rows={3} value={message} onChange={e=>setMessage(e.target.value)}/></div>}
    {(mode==='email'||mode==='vcard')&&<div className="field"><label htmlFor="qr-email">Email address</label><input id="qr-email" type="email" value={email} onChange={e=>setEmail(e.target.value)}/></div>}
    {mode==='email'&&<div className="field"><label htmlFor="qr-subject">Subject</label><input id="qr-subject" value={subject} onChange={e=>setSubject(e.target.value)}/></div>}
    {mode==='vcard'&&<div className="field"><label htmlFor="qr-name">Full name</label><input id="qr-name" value={name} onChange={e=>setName(e.target.value)}/></div>}
    {mode==='location'&&<div className="field-row"><div className="field"><label htmlFor="qr-lat">Latitude</label><input id="qr-lat" value={lat} onChange={e=>setLat(e.target.value)} placeholder="25.3960"/></div><div className="field"><label htmlFor="qr-lng">Longitude</label><input id="qr-lng" value={lng} onChange={e=>setLng(e.target.value)} placeholder="68.3578"/></div></div>}
    <div className="field-row">
      <div className="field"><label htmlFor="qr-size">Download size</label><select id="qr-size" value={size} onChange={e=>setSize(e.target.value)}><option value="512">512 px</option><option value="1024">1024 px</option><option value="2048">2048 px, print</option></select></div>
      <div className="field"><label htmlFor="qr-color">Code colour</label><input id="qr-color" type="color" value={color} onChange={e=>setColor(e.target.value)}/></div>
      <div className="field"><label htmlFor="qr-bg">Background</label><input id="qr-bg" type="color" value={bg} onChange={e=>setBg(e.target.value)}/></div>
      <div className="field"><label htmlFor="qr-logo">Centre logo (optional)</label><input id="qr-logo" type="file" accept="image/*" onChange={e=>onLogo(e.target.files?.[0])}/></div>
    </div>
    <ErrorBox message={qrError}/>
    <QrPreview value={qrValue} size={size} fileName="freefixbox-qr.png" alt="QR code preview" emptyText="Fill the details above and your QR code will appear here." color={color} bg={bg} logo={logo}/>
    {qrValue&&<div className="tool-actions"><button type="button" className="btn btn-ghost" onClick={()=>void downloadSvg()}>Download SVG</button></div>}
    <div className="field"><label htmlFor="qr-decode">Read a QR code from an image</label><input id="qr-decode" type="file" accept="image/*" onChange={e=>void decode(e.target.files?.[0])}/><span className="muted">The image stays on your device.</span></div>
    <ErrorBox message={decodeError}/>{decoded&&<OutputArea id="qr-decoded" label="QR code contents" value={decoded} rows={3}/>}
    <Actions copyText={decoded||qrValue} copyLabel="Copy contents" onReset={()=>{setText('');setPhone('');setMessage('');setName('');setEmail('');setSubject('');setSsid('');setPassword('');setSecurity('WPA');setHidden(false);setLat('');setLng('');setLogo('');setDecoded('');setDecodeError('');}}/>
  </div>;
}

export function WifiQrGenerator({ preset }: { preset?: Preset }) {
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [security, setSecurity] = useState(typeof preset?.security === 'string' ? preset.security : 'WPA');
  const [hidden, setHidden] = useState(false);
  const [size, setSize] = useState('512');

  let payload = '';
  let payloadError = '';
  if (ssid.trim()) {
    try { payload = wifiQrPayload({ ssid, password, security, hidden }); }
    catch (e) { payloadError = e instanceof Error ? e.message : 'Check the Wi-Fi details.'; }
  }

  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="wifi-ssid">Wi-Fi network name (SSID)</label>
        <input id="wifi-ssid" type="text" value={ssid} onChange={(e) => setSsid(e.target.value)} placeholder="For example HomeWiFi" />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="wifi-security">Security type</label>
          <select id="wifi-security" value={security} onChange={(e) => setSecurity(e.target.value)}>
            <option value="WPA">WPA / WPA2 / WPA3 (most networks)</option>
            <option value="WEP">WEP (old routers)</option>
            <option value="nopass">No password (open network)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="wifi-size">Download size</label>
          <select id="wifi-size" value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="256">Small, 256 px</option>
            <option value="512">Medium, 512 px</option>
            <option value="1024">Large, 1024 px</option>
          </select>
        </div>
      </div>
      {security !== 'nopass' && (
        <div className="field">
          <label htmlFor="wifi-password">Wi-Fi password</label>
          <input id="wifi-password" type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
          <span className="muted">The password goes inside the QR code only. It is never uploaded or stored.</span>
        </div>
      )}
      <label className="check"><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} /> Hidden network (name does not show in Wi-Fi lists)</label>
      <ErrorBox message={payloadError} />
      <QrPreview
        value={payload}
        size={size}
        fileName="freefixbox-wifi-qr.png"
        alt="Wi-Fi QR code preview. Guests scan it to join the network."
        emptyText="Your Wi-Fi QR code will appear here once you add the network name."
      />
      {payload && <p className="muted">Print it for guests or your shop counter. Scanning joins the network without typing the password.</p>}
      <Actions copyText={payload} copyLabel="Copy setup text" onReset={() => { setSsid(''); setPassword(''); setHidden(false); }} />
    </div>
  );
}

/* ---------------- Gradient, palette, caption, UTM, sizes, emoji, username ----------------
   Upgraded creator tools. ToolWorkbench should point these slugs here:
   gradient-generator, color-palette-generator, caption-generator, utm-builder,
   social-media-size-checker, emoji-picker, username-generator. */

export function GradientGenerator() {
  const [colors, setColors] = useState<{ hex: string; stop: number }[]>([
    { hex: '#0ea5e9', stop: 0 }, { hex: '#1e3a8a', stop: 100 },
  ]);
  const [type, setType] = useState('linear');
  const [angle, setAngle] = useState('90');
  const [format, setFormat] = useState('css');
  const opts = { colors, type, angle: Number(angle) || 0 };
  const [output, error] = attempt(() => gradientExport(opts, format));
  const [preview] = attempt(() => gradientValue(opts));
  const setColor = (i: number, patch: Partial<{ hex: string; stop: number }>) =>
    setColors((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const randomise = () => {
    const r = randomGradient();
    setColors(r.colors); setAngle(String(r.angle)); setType('linear');
  };
  return (
    <div className="tool">
      {colors.map((c, i) => (
        <div className="field-row" key={i}>
          <div className="field"><label htmlFor={`creator-gradient-color-${i}`}>Colour {i + 1}</label>
            <input id={`creator-gradient-color-${i}`} type="color" value={c.hex} onChange={(e) => setColor(i, { hex: e.target.value })} /></div>
          <div className="field"><label htmlFor={`creator-gradient-stop-${i}`}>Position % (0 to 100)</label>
            <input id={`creator-gradient-stop-${i}`} type="number" min="0" max="100" value={c.stop}
              onChange={(e) => setColor(i, { stop: Number(e.target.value) })} /></div>
          {colors.length > 2 && (
            <div className="field"><span className="muted">Remove</span>
              <button type="button" className="btn btn-ghost" aria-label={`Remove colour ${i + 1}`}
                onClick={() => setColors((cs) => cs.filter((_, j) => j !== i))}>Remove</button></div>
          )}
        </div>
      ))}
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" disabled={colors.length >= 5}
          onClick={() => setColors((cs) => [...cs, { hex: '#f59e0b', stop: 50 }])}>Add a colour</button>
        <button type="button" className="btn btn-ghost" onClick={randomise}>Random gradient</button>
        <button type="button" className="btn btn-ghost" aria-label="Swap the first and last colours"
          onClick={() => setColors((cs) => [...cs].reverse())}>Reverse colours</button>
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="creator-gradient-type">Gradient type</label>
          <select id="creator-gradient-type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="linear">Linear</option><option value="radial">Radial (circle)</option><option value="conic">Conic (sweep)</option>
          </select></div>
        <div className="field"><label htmlFor="creator-gradient-direction">Direction</label>
          <select id="creator-gradient-direction" value={GRADIENT_DIRECTIONS.find((d) => String(d.angle) === angle)?.id ?? 'custom'}
            onChange={(e) => { const d = GRADIENT_DIRECTIONS.find((x) => x.id === e.target.value); if (d) setAngle(String(d.angle)); }}>
            {GRADIENT_DIRECTIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            <option value="custom">Custom angle below</option>
          </select></div>
        <div className="field"><label htmlFor="creator-gradient-angle">Angle in degrees</label>
          <input id="creator-gradient-angle" type="number" min="0" max="359" value={angle} onChange={(e) => setAngle(e.target.value)} /></div>
        <div className="field"><label htmlFor="creator-gradient-format">Export format</label>
          <select id="creator-gradient-format" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="css">CSS background</option><option value="value">CSS value only</option>
            <option value="variable">CSS variable</option><option value="scss">SCSS variable</option>
            <option value="tailwind">Tailwind class</option>
          </select></div>
      </div>
      <div role="img" aria-label={`Gradient preview, ${colors.map((c) => c.hex).join(' to ')}`}
        style={{ height: 120, borderRadius: 12, border: '1px solid #e5e7eb', background: preview ?? undefined }} />
      <ErrorBox message={error} />
      <OutputArea id="creator-gradient-output" label="Copy-ready code" value={output ?? ''} rows={3} />
      <Actions copyText={output ?? ''} onReset={() => {
        setColors([{ hex: '#0ea5e9', stop: 0 }, { hex: '#1e3a8a', stop: 100 }]);
        setType('linear'); setAngle('90'); setFormat('css');
      }} />
    </div>
  );
}

export function ColorPaletteGenerator() {
  const [seed, setSeed] = useState('#0ea5e9');
  const [harmony, setHarmony] = useState('analogous');
  const [count, setCount] = useState('5');
  const [format, setFormat] = useState('css');
  const [palette, error] = attempt(() => harmonyPalette(seed, harmony, Number(count) || 5));
  const [output] = attempt(() => (palette ? paletteExport(palette, format) : ''));
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="creator-palette-seed">Starting colour</label>
          <input id="creator-palette-seed" type="color" value={seed} onChange={(e) => setSeed(e.target.value)} /></div>
        <div className="field"><label htmlFor="creator-palette-harmony">Harmony type</label>
          <select id="creator-palette-harmony" value={harmony} onChange={(e) => setHarmony(e.target.value)}>
            {HARMONY_TYPES.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
          </select></div>
        <div className="field"><label htmlFor="creator-palette-count">How many colours (3 to 10)</label>
          <input id="creator-palette-count" type="number" min="3" max="10" value={count} onChange={(e) => setCount(e.target.value)} /></div>
        <div className="field"><label htmlFor="creator-palette-format">Export format</label>
          <select id="creator-palette-format" value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="css">CSS variables</option><option value="hex">Hex list</option>
            <option value="scss">SCSS variables</option><option value="tailwind">Tailwind colours</option>
            <option value="json">JSON</option>
          </select></div>
      </div>
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost"
          onClick={() => setSeed(`#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}`)}>
          Random starting colour
        </button>
      </div>
      <ErrorBox message={error} />
      {palette && (
        <div className="grid" aria-label="Generated palette">
          {palette.map((c) => (
            <div key={c.hex} className="card">
              <div role="img" aria-label={`Colour ${c.hex}, ${c.role}`}
                style={{ height: 64, borderRadius: 8, background: c.hex, border: '1px solid #e5e7eb' }} />
              <p>{c.hex}<br /><span className="muted">{c.role}, {c.rgb}, {c.hsl}</span></p>
              <CopyButton text={c.hex} label={`Copy ${c.hex}`} />
            </div>
          ))}
        </div>
      )}
      <OutputArea id="creator-palette-output" label="Exported palette" value={output ?? ''} rows={7} />
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" disabled={!output}
          aria-label="Download the palette export as a text file"
          onClick={() => downloadText(output ?? '', `freefixbox-palette.${format === 'json' ? 'json' : 'txt'}`)}>
          Download export
        </button>
      </div>
      <Actions copyText={output ?? ''} onReset={() => { setSeed('#0ea5e9'); setHarmony('analogous'); setCount('5'); setFormat('css'); }} />
    </div>
  );
}

export function CaptionGenerator() {
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('friendly');
  const [platform, setPlatform] = useState('instagram');
  const [length, setLength] = useState('medium');
  const [cta, setCta] = useState('question');
  const [hashtags, setHashtags] = useState('5');
  const [emoji, setEmoji] = useState(true);
  const [result, error] = attempt(() => (topic.trim().length >= 2
    ? captionOptions({ topic, tone, platform, length, cta, emoji, hashtagCount: Number(hashtags) || 0 }) : null));
  return (
    <div className="tool">
      <div className="field"><label htmlFor="creator-caption-topic">What is the post about?</label>
        <input id="creator-caption-topic" value={topic} onChange={(e) => setTopic(e.target.value)}
          placeholder="For example: morning chai with friends" /></div>
      <div className="field-row">
        <div className="field"><label htmlFor="creator-caption-tone">Tone</label>
          <select id="creator-caption-tone" value={tone} onChange={(e) => setTone(e.target.value)}>
            <option value="friendly">Friendly</option><option value="funny">Funny</option>
            <option value="professional">Professional</option><option value="motivational">Motivational</option>
            <option value="poetic">Poetic</option>
          </select></div>
        <div className="field"><label htmlFor="creator-caption-platform">Platform</label>
          <select id="creator-caption-platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="instagram">Instagram</option><option value="tiktok">TikTok</option>
            <option value="linkedin">LinkedIn</option><option value="x">X (Twitter)</option>
            <option value="youtube">YouTube</option><option value="facebook">Facebook</option>
          </select></div>
        <div className="field"><label htmlFor="creator-caption-length">Length</label>
          <select id="creator-caption-length" value={length} onChange={(e) => setLength(e.target.value)}>
            <option value="short">Short, one line</option><option value="medium">Medium</option><option value="long">Long</option>
          </select></div>
        <div className="field"><label htmlFor="creator-caption-cta">Call to action</label>
          <select id="creator-caption-cta" value={cta} onChange={(e) => setCta(e.target.value)}>
            <option value="question">Ask a question</option><option value="save">Save this</option>
            <option value="share">Share this</option><option value="follow">Follow for more</option>
            <option value="none">None</option>
          </select></div>
        <div className="field"><label htmlFor="creator-caption-hashtags">Hashtags (0 to 30)</label>
          <input id="creator-caption-hashtags" type="number" min="0" max="30" value={hashtags} onChange={(e) => setHashtags(e.target.value)} /></div>
      </div>
      <label className="check"><input type="checkbox" checked={emoji} onChange={(e) => setEmoji(e.target.checked)} /> Start with an emoji</label>
      <p className="muted">Ready-made caption templates filled with your topic. Edit them in your own voice before posting.</p>
      <ErrorBox message={error} />
      {result && (
        <ul className="palette-list" aria-label="Caption ideas">
          {result.map((caption) => (
            <li key={caption.text}><span>{caption.text}<br />
              <span className="muted">{caption.characters} of {caption.limit} characters{caption.overLimit ? ', over the platform limit' : ''}</span></span>
              <CopyButton text={caption.text} label="Copy this caption" /></li>
          ))}
        </ul>
      )}
      <Actions copyText={result ? result.map((c) => c.text).join('\n\n---\n\n') : ''}
        onReset={() => { setTopic(''); setTone('friendly'); setPlatform('instagram'); setLength('medium'); setCta('question'); setHashtags('5'); setEmoji(true); }} />
    </div>
  );
}

export function UtmBuilder() {
  const [presetId, setPresetId] = useState('custom');
  const [url, setUrl] = useState(''); const [source, setSource] = useState('');
  const [medium, setMedium] = useState(''); const [campaign, setCampaign] = useState('');
  const [term, setTerm] = useState(''); const [content, setContent] = useState('');
  const [lowercase, setLowercase] = useState(true);
  const applyPreset = (id: string) => {
    setPresetId(id);
    const preset = UTM_PRESETS.find((p) => p.id === id);
    if (preset && id !== 'custom') { setSource(preset.source); setMedium(preset.medium); setContent(preset.content); }
  };
  const ready = url && source && medium && campaign;
  const [result, error] = attempt(() => (ready
    ? buildUtm({ url, source, medium, campaign, term, content, lowercase }) : null));
  const field = (id: string, label: string, value: string, set: (v: string) => void, placeholder?: string) => (
    <div className="field"><label htmlFor={id}>{label}</label>
      <input id={id} value={value} placeholder={placeholder} onChange={(e) => set(e.target.value)} /></div>
  );
  return (
    <div className="tool">
      <div className="field"><label htmlFor="creator-utm-preset">Preset (fills source, medium and content)</label>
        <select id="creator-utm-preset" value={presetId} onChange={(e) => applyPreset(e.target.value)}>
          {UTM_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select></div>
      {field('creator-utm-url', 'Page URL', url, setUrl, 'https://yourwebsite.com/tools/')}
      <div className="field-row">
        {field('creator-utm-source', 'Source (where the click comes from)', source, setSource, 'instagram')}
        {field('creator-utm-medium', 'Medium (type of link)', medium, setMedium, 'social')}
        {field('creator-utm-campaign', 'Campaign name', campaign, setCampaign, 'launch_2027')}
      </div>
      <div className="field-row">
        {field('creator-utm-term', 'Term (optional, paid keywords)', term, setTerm)}
        {field('creator-utm-content', 'Content (optional, which link)', content, setContent, 'bio_link')}
      </div>
      <label className="check"><input type="checkbox" checked={lowercase} onChange={(e) => setLowercase(e.target.checked)} />
        Lowercase values (recommended, so reports do not split)</label>
      <ErrorBox message={error} />
      <OutputArea id="creator-utm-output" label="Tracked link" value={result?.url ?? ''} rows={3} />
      {result && <p className="muted" aria-live="polite">
        Parameters: {Object.entries(result.params).map(([k, v]) => `${k}=${v}`).join(', ')}. Existing link parameters are kept.
      </p>}
      <Actions copyText={result?.url ?? ''} copyLabel="Copy tracked link"
        onReset={() => { setPresetId('custom'); setUrl(''); setSource(''); setMedium(''); setCampaign(''); setTerm(''); setContent(''); setLowercase(true); }} />
    </div>
  );
}

export function SocialMediaSizeChecker() {
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [platform, setPlatform] = useState('all');
  const platforms = [...new Set(SOCIAL_SIZE_CATALOG.map((s) => s.platform))];
  const [result, error] = attempt(() => (width && height ? checkSocialSizeV2(width, height, { platform }) : null));
  const browse = SOCIAL_SIZE_CATALOG.filter((s) => platform === 'all' || s.platform === platform);
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="creator-social-width">Image width (pixels)</label>
          <input id="creator-social-width" type="number" inputMode="numeric" value={width} placeholder="1080" onChange={(e) => setWidth(e.target.value)} /></div>
        <div className="field"><label htmlFor="creator-social-height">Image height (pixels)</label>
          <input id="creator-social-height" type="number" inputMode="numeric" value={height} placeholder="1350" onChange={(e) => setHeight(e.target.value)} /></div>
        <div className="field"><label htmlFor="creator-social-platform">Platform</label>
          <select id="creator-social-platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="all">All platforms</option>
            {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
          </select></div>
      </div>
      <ErrorBox message={error} />
      {result && (
        <>
          <dl className="stat-grid" aria-live="polite">
            <div><dt>Aspect ratio</dt><dd>{result.ratioText}</dd></div>
            <div><dt>Ratio value</dt><dd>{result.aspectRatio}</dd></div>
            <div><dt>Megapixels</dt><dd>{result.megapixels}</dd></div>
          </dl>
          <ul className="palette-list" aria-label="Closest platform sizes">
            {result.matches.map((m) => (
              <li key={m.name}><span className="file-name">{m.name}</span>
                <span className="muted">{m.width} x {m.height}
                  {m.exact ? ', exact match' : `, centre-crop loses about ${m.cropPercent}%${m.bigEnough ? ', big enough' : ', your image is smaller and may look soft'}`}
                </span></li>
            ))}
          </ul>
        </>
      )}
      <div className="field"><span className="muted">Recommended sizes{platform === 'all' ? ' for every platform' : ` for ${platform}`} ({browse.length})</span>
        <ul className="palette-list" aria-label="Recommended platform sizes">
          {browse.map((s) => (
            <li key={s.name}><span className="file-name">{s.name}</span><span className="muted">{s.width} x {s.height}</span>
              <CopyButton text={`${s.width}x${s.height}`} label={`Copy size for ${s.name}`} /></li>
          ))}
        </ul>
      </div>
      <Actions copyText={result ? `${result.width} x ${result.height}, aspect ${result.ratioText}` : ''}
        onReset={() => { setWidth(''); setHeight(''); setPlatform('all'); }} />
    </div>
  );
}

export function EmojiPicker() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [picked, setPicked] = useState('');
  const groups = searchEmojisV2(query, category);
  const total = groups.reduce((n, g) => n + g.emojis.length, 0);
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="creator-emoji-search">Search emojis</label>
          <input id="creator-emoji-search" value={query} placeholder="Try: love, chai, fire, study"
            onChange={(e) => setQuery(e.target.value)} /></div>
        <div className="field"><label htmlFor="creator-emoji-category">Category</label>
          <select id="creator-emoji-category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All categories</option>
            {EMOJI_CATEGORIES.map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
          </select></div>
      </div>
      <div className="chip-row" role="group" aria-label="Quick categories">
        {['all', ...EMOJI_CATEGORIES.map((g) => g.name)].map((name) => (
          <button key={name} type="button" className={`btn btn-ghost btn-small${category === name ? ' chip-active' : ''}`}
            aria-pressed={category === name} aria-label={`Show ${name === 'all' ? 'all' : name} emojis`}
            onClick={() => setCategory(name)}>{name === 'all' ? 'All' : name}</button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="creator-emoji-picked">Your picked emojis</label>
        <input id="creator-emoji-picked" type="text" value={picked} onChange={(e) => setPicked(e.target.value)}
          placeholder="Tap emojis below to add them here" />
      </div>
      <p className="muted" aria-live="polite">{total} emojis shown. Tap one to add it, then copy the row.</p>
      {groups.length === 0 && <p className="muted">No emojis match that search. Try a simpler word.</p>}
      {groups.map((group) => (
        <div key={group.name} className="field">
          <span className="muted">{group.name}</span>
          <div className="chip-row">
            {group.emojis.map(([emoji, words]) => (
              <button key={emoji} type="button" className="btn btn-ghost btn-small"
                aria-label={`Add ${words} emoji`} title={words}
                onClick={() => setPicked((p) => p + emoji)}>{emoji}</button>
            ))}
          </div>
        </div>
      ))}
      <Actions copyText={picked} copyLabel="Copy picked emojis"
        onReset={() => { setQuery(''); setCategory('all'); setPicked(''); }} />
    </div>
  );
}

export function UsernameGenerator() {
  const [name, setName] = useState('');
  const [style, setStyle] = useState('mixed');
  const [separator, setSeparator] = useState('none');
  const [numbers, setNumbers] = useState(false);
  const [count, setCount] = useState('20');
  const [result, error] = attempt(() => (name.trim()
    ? usernameStyles(name, { style, separator, numbers, count: Number(count) || 20 }) : null));
  const output = result ? result.join('\n') : '';
  return (
    <div className="tool">
      <div className="field"><label htmlFor="creator-username-name">Your name or keyword</label>
        <input id="creator-username-name" type="text" value={name} placeholder="Ahmed Saffar"
          onChange={(e) => setName(e.target.value)} /></div>
      <div className="field-row">
        <div className="field"><label htmlFor="creator-username-style">Style</label>
          <select id="creator-username-style" value={style} onChange={(e) => setStyle(e.target.value)}>
            <option value="mixed">Mixed styles</option><option value="professional">Professional</option>
            <option value="creative">Creative</option><option value="short">Short</option>
            <option value="gaming">Gaming</option><option value="business">Business / shop</option>
          </select></div>
        <div className="field"><label htmlFor="creator-username-separator">Between words</label>
          <select id="creator-username-separator" value={separator} onChange={(e) => setSeparator(e.target.value)}>
            <option value="none">Nothing</option><option value="dot">Dot (.)</option><option value="underscore">Underscore (_)</option>
          </select></div>
        <div className="field"><label htmlFor="creator-username-count">How many ideas</label>
          <input id="creator-username-count" type="number" min="1" max="40" value={count} onChange={(e) => setCount(e.target.value)} /></div>
      </div>
      <label className="check"><input type="checkbox" checked={numbers} onChange={(e) => setNumbers(e.target.checked)} />
        Also add number versions like 01 and 99</label>
      <ErrorBox message={error} />
      {result && (
        <ul className="palette-list" aria-label="Username ideas with copy buttons">
          {result.map((idea) => (
            <li key={idea}><span>{idea} <span className="muted">({idea.length} characters)</span></span>
              <CopyButton text={idea} label={`Copy username ${idea}`} /></li>
          ))}
        </ul>
      )}
      <OutputArea id="creator-username-output" label="All username ideas" value={output} rows={6} />
      <p className="muted">Ideas only, kept within Instagram rules (3 to 30 characters). Availability depends on each platform, so check before you print it anywhere.</p>
      <Actions copyText={output}
        onReset={() => { setName(''); setStyle('mixed'); setSeparator('none'); setNumbers(false); setCount('20'); }} />
    </div>
  );
}

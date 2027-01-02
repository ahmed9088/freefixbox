'use client';
import { useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { makeHashtags, makeYoutubeTitles } from '@/lib/toolLogic';
import { whatsappQrLink, wifiQrPayload } from '@/lib/wave4Logic';
import type { Preset } from './ImageTools';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

export function HashtagGenerator() {
  const [text, setText] = useState('');
  const [result, error] = attempt(() => (text.trim() ? makeHashtags(text) : null));
  const output = result ? result.join(' ') : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="hash-input">Your topic or caption keywords</label>
        <textarea id="hash-input" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="free pdf tools for students in pakistan" />
      </div>
      {result && <p className="muted" aria-live="polite">{result.length} hashtags, ready to paste.</p>}
      <ErrorBox message={error} />
      <OutputArea id="hash-output" label="Hashtags" value={output} rows={4} />
      <Actions copyText={output} onReset={() => setText('')} />
    </div>
  );
}

export function YoutubeTitleGenerator() {
  const [topic, setTopic] = useState('');
  const [result, error] = attempt(() => (topic.trim() ? makeYoutubeTitles(topic) : null));
  const output = result ? result.join('\n') : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="yt-input">What is your video about?</label>
        <input id="yt-input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. compress a photo to 50KB" />
      </div>
      <ErrorBox message={error} />
      <OutputArea id="yt-output" label="Title ideas" value={output} rows={10} />
      <Actions copyText={output} onReset={() => setTopic('')} />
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
  const [text,setText]=useState('https://www.itsahmed.tech');
  const [phone,setPhone]=useState(''); const [message,setMessage]=useState('');
  const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [subject,setSubject]=useState('');
  const [ssid,setSsid]=useState(''); const [password,setPassword]=useState('');
  const [lat,setLat]=useState(''); const [lng,setLng]=useState('');
  const [size,setSize]=useState('1024'); const [color,setColor]=useState('#0b2a4a'); const [bg,setBg]=useState('#ffffff');
  const [logo,setLogo]=useState(''); const [decoded,setDecoded]=useState(''); const [decodeError,setDecodeError]=useState('');
  const esc=(v:string)=>v.replace(/([\\;,:\"])/g,'\\$1');
  let qrValue='';
  try{
    if(mode==='url') qrValue=text.trim()?( /^https?:\/\//i.test(text.trim())?text.trim():'https://'+text.trim()):'';
    else if(mode==='text'||mode==='image') qrValue=text.trim();
    else if(mode==='whatsapp') qrValue=phone?whatsappQrLink(phone,message):'';
    else if(mode==='wifi') qrValue=ssid?wifiQrPayload({ssid,password,security:'WPA',hidden:false}):'';
    else if(mode==='email') qrValue=email?`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`:'';
    else if(mode==='sms') qrValue=phone?`sms:${phone}?&body=${encodeURIComponent(message)}`:'';
    else if(mode==='phone') qrValue=phone?`tel:${phone.replace(/\s/g,'')}`:'';
    else if(mode==='location') qrValue=lat&&lng?`geo:${lat},${lng}`:'';
    else if(mode==='vcard') qrValue=name?`BEGIN:VCARD\nVERSION:3.0\nFN:${esc(name)}\nTEL:${phone}\nEMAIL:${email}\nURL:${text}\nEND:VCARD`:'';
  }catch{qrValue='';}
  const onLogo=(f?:File)=>{if(!f)return;const r=new FileReader();r.onload=()=>setLogo(String(r.result));r.readAsDataURL(f);};
  const decode=async(f?:File)=>{if(!f)return;setDecodeError('');try{const BD=(window as any).BarcodeDetector;if(!BD)throw new Error('QR scanning from an image is not supported in this browser. Try Chrome or Edge.');const bmp=await createImageBitmap(f);const codes=await new BD({formats:['qr_code']}).detect(bmp);if(!codes.length)throw new Error('No QR code was found in that image.');setDecoded(codes[0].rawValue);}catch(e){setDecodeError(e instanceof Error?e.message:'Could not read that QR code.');}};
  const downloadSvg=async()=>{const svg=await QRCode.toString(qrValue,{type:'svg',margin:4,color:{dark:color,light:bg},errorCorrectionLevel:logo?'H':'M'});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));a.download='freefixbox-qr.svg';a.click();};
  return <div className="tool">
    <div className="field"><label htmlFor="qr-mode">QR code type</label><select id="qr-mode" value={mode} onChange={e=>setMode(e.target.value)}>
      <option value="url">Website link</option><option value="text">Plain text</option><option value="wifi">Wi-Fi</option><option value="whatsapp">WhatsApp chat</option><option value="vcard">Contact card</option><option value="email">Email</option><option value="sms">SMS</option><option value="phone">Phone call</option><option value="location">Map location</option><option value="image">Image link</option>
    </select><span className="muted">One tool for every QR job. The code holds the details directly and never expires.</span></div>
    {(mode==='url'||mode==='text'||mode==='image'||mode==='vcard')&&<div className="field"><label>{mode==='image'?'Image link':mode==='vcard'?'Website (optional)':'Link or text'}</label><textarea rows={3} value={text} onChange={e=>setText(e.target.value)} placeholder={mode==='image'?'Paste a public image link. A photo itself cannot fit inside a QR code.':'https://example.com'}/></div>}
    {mode==='wifi'&&<><div className="field"><label>Wi-Fi network name</label><input value={ssid} onChange={e=>setSsid(e.target.value)}/></div><div className="field"><label>Wi-Fi password</label><input value={password} onChange={e=>setPassword(e.target.value)} autoComplete="off"/></div></>}
    {(mode==='whatsapp'||mode==='sms'||mode==='phone'||mode==='vcard')&&<div className="field"><label>Phone number with country code</label><input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+92 300 1234567"/></div>}
    {(mode==='whatsapp'||mode==='sms'||mode==='email')&&<div className="field"><label>Message</label><textarea rows={3} value={message} onChange={e=>setMessage(e.target.value)}/></div>}
    {(mode==='email'||mode==='vcard')&&<div className="field"><label>Email address</label><input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></div>}
    {mode==='email'&&<div className="field"><label>Subject</label><input value={subject} onChange={e=>setSubject(e.target.value)}/></div>}
    {mode==='vcard'&&<div className="field"><label>Full name</label><input value={name} onChange={e=>setName(e.target.value)}/></div>}
    {mode==='location'&&<div className="field-row"><div className="field"><label>Latitude</label><input value={lat} onChange={e=>setLat(e.target.value)} placeholder="25.3960"/></div><div className="field"><label>Longitude</label><input value={lng} onChange={e=>setLng(e.target.value)} placeholder="68.3578"/></div></div>}
    <div className="field-row">
      <div className="field"><label>Download size</label><select value={size} onChange={e=>setSize(e.target.value)}><option value="512">512 px</option><option value="1024">1024 px</option><option value="2048">2048 px, print</option></select></div>
      <div className="field"><label>Code colour</label><input type="color" value={color} onChange={e=>setColor(e.target.value)}/></div>
      <div className="field"><label>Background</label><input type="color" value={bg} onChange={e=>setBg(e.target.value)}/></div>
      <div className="field"><label>Centre logo (optional)</label><input type="file" accept="image/*" onChange={e=>onLogo(e.target.files?.[0])}/></div>
    </div>
    <QrPreview value={qrValue} size={size} fileName="freefixbox-qr.png" alt="QR code preview" emptyText="Fill the details above and your QR code will appear here." color={color} bg={bg} logo={logo}/>
    {qrValue&&<div className="tool-actions"><button type="button" className="btn btn-ghost" onClick={()=>void downloadSvg()}>Download SVG</button></div>}
    <div className="field"><label>Read a QR code from an image</label><input type="file" accept="image/*" onChange={e=>void decode(e.target.files?.[0])}/><span className="muted">The image stays on your device.</span></div>
    <ErrorBox message={decodeError}/>{decoded&&<OutputArea id="qr-decoded" label="QR code contents" value={decoded} rows={3}/>}
    <Actions copyText={decoded||qrValue} copyLabel="Copy contents" onReset={()=>{setText('');setPhone('');setMessage('');setLogo('');setDecoded('');}}/>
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

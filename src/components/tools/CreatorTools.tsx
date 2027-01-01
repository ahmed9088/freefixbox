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
function QrPreview({ value, size, fileName, alt, emptyText }: {
  value: string; size: string; fileName: string; alt: string; emptyText: string;
}) {
  const qr = useMemo(() => {
    if (!value) return null;
    try {
      const created = QRCode.create(value, { errorCorrectionLevel: 'M' });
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
  }, [value]);

  const download = async () => {
    const url = await QRCode.toDataURL(value, { width: Number(size), margin: 4, errorCorrectionLevel: 'M' });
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
          <rect x={-4} y={-4} width={qr.modules + 8} height={qr.modules + 8} fill="#ffffff" />
          <path d={qr.path} fill="#0b2a4a" />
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
  const whatsappMode = preset?.mode === 'whatsapp';
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [text, setText] = useState('https://www.itsahmed.tech');
  const [size, setSize] = useState('512');

  const qrValue = whatsappMode
    ? (() => { try { return whatsappQrLink(phone, message); } catch { return ''; } })()
    : text.trim();

  return (
    <div className="tool">
      {whatsappMode ? (
        <>
          <div className="field">
            <label htmlFor="qr-phone">WhatsApp number with country code</label>
            <input id="qr-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 1234567" />
            <span className="muted">Scanning opens a chat with this number. The code never expires.</span>
          </div>
          <div className="field">
            <label htmlFor="qr-message">Pre-filled message (optional)</label>
            <input id="qr-message" type="text" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hello, I saw your shop poster" />
          </div>
          {phone.trim() && !qrValue && <p className="tool-error" role="alert">Type the number with country code, for example +92 300 1234567.</p>}
        </>
      ) : (
        <div className="field">
          <label htmlFor="qr-input">Link or text for the QR code</label>
          <textarea id="qr-input" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="https://example.com" />
        </div>
      )}
      <div className="field">
        <label htmlFor="qr-size">Download size</label>
        <select id="qr-size" value={size} onChange={(e) => setSize(e.target.value)}>
          <option value="256">Small, 256 px</option>
          <option value="512">Medium, 512 px</option>
          <option value="1024">Large, 1024 px</option>
        </select>
      </div>
      <QrPreview
        value={qrValue}
        size={size}
        fileName="freefixbox-qr.png"
        alt="QR code preview for the text you entered"
        emptyText={whatsappMode ? 'Your QR code will appear here once you add a number.' : 'Your QR code will appear here once you add a link or text.'}
      />
      {qrValue && <p className="muted">This QR code never expires. It holds your text directly, with no tracking link in between.</p>}
      <Actions copyText={qrValue} copyLabel="Copy text" onReset={() => { setText(''); setPhone(''); setMessage(''); setSize('512'); }} />
    </div>
  );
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

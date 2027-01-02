'use client';
import { useMemo, useState } from 'react';
import { barcodeEncode, invoiceTotals, zakatCalc } from '@/lib/newToolsLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Field({ id, label, value, onChange, type = 'number', hint }: {
  id: string; label: string; value: string; onChange: (v: string) => void; type?: string; hint?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} inputMode={type === 'number' ? 'decimal' : undefined}
        autoComplete="off" value={value} min={type === 'number' ? 0 : undefined} step="any"
        aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
      {hint && <span className="muted" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}

/* ---------------- Zakat calculator ---------------- */
export function ZakatCalculator() {
  const [f, setF] = useState({ cash: '', goldGrams: '', goldPricePerGram: '', silverGrams: '', silverPricePerGram: '', businessAssets: '', receivables: '', debts: '', nisabBasis: 'silver' });
  const set = (k: string) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const ready = f.cash !== '' || f.goldGrams !== '' || f.silverGrams !== '' || f.businessAssets !== '' || f.receivables !== '';
  const [text, error] = attempt(() => {
    if (!ready) return '';
    const r = zakatCalc(f);
    return [
      `Total zakatable assets: ${money(r.totalAssets)}`,
      `Less debts: ${money(r.debts)}`,
      `Net wealth: ${money(r.netWealth)}`,
      `Nisab (${r.nisabBasis} basis): ${money(r.nisab)}`,
      r.due ? `Zakat due at 2.5 percent: ${money(r.zakat)}` : `Below nisab by ${money(r.shortfall)}, so no zakat is due on these figures.`,
    ].join('\n');
  });
  return (
    <div className="tool">
      <div className="field-row">
        <Field id="zakat-cash" label="Cash and bank balance" value={f.cash} onChange={set('cash')} />
        <Field id="zakat-business" label="Business stock and assets (optional)" value={f.businessAssets} onChange={set('businessAssets')} />
        <Field id="zakat-receivables" label="Money owed to you (optional)" value={f.receivables} onChange={set('receivables')} />
        <Field id="zakat-debts" label="Debts you owe (optional)" value={f.debts} onChange={set('debts')} />
      </div>
      <div className="field-row">
        <Field id="zakat-gold-g" label="Gold you own (grams)" value={f.goldGrams} onChange={set('goldGrams')} hint="One tola is 11.664 grams." />
        <Field id="zakat-gold-price" label="Gold price per gram today" value={f.goldPricePerGram} onChange={set('goldPricePerGram')} />
        <Field id="zakat-silver-g" label="Silver you own (grams)" value={f.silverGrams} onChange={set('silverGrams')} />
        <Field id="zakat-silver-price" label="Silver price per gram today" value={f.silverPricePerGram} onChange={set('silverPricePerGram')} />
      </div>
      <div className="field">
        <label htmlFor="zakat-basis">Nisab basis</label>
        <select id="zakat-basis" value={f.nisabBasis} onChange={(e) => set('nisabBasis')(e.target.value)}>
          <option value="silver">Silver, 612.36 grams (lower threshold, more common for mixed wealth)</option>
          <option value="gold">Gold, 87.48 grams</option>
        </select>
      </div>
      <p className="muted">Prices are entered by you because they change daily. For a personal ruling, confirm with a scholar you trust.</p>
      <ErrorBox message={error} />
      <OutputArea id="zakat-output" label="Your zakat" value={text ?? ''} rows={5} />
      <Actions copyText={text ?? ''} onReset={() => setF({ cash: '', goldGrams: '', goldPricePerGram: '', silverGrams: '', silverPricePerGram: '', businessAssets: '', receivables: '', debts: '', nisabBasis: 'silver' })} />
    </div>
  );
}

/* ---------------- Barcode generator ---------------- */
export function BarcodeGenerator() {
  const [type, setType] = useState('ean13');
  const [value, setValue] = useState('');
  const [height, setHeight] = useState('120');
  const [result, error] = attempt(() => (value.trim() ? barcodeEncode(value, type) : null));
  const svg = useMemo(() => {
    if (!result) return '';
    const moduleWidth = 3;
    const quiet = 10 * moduleWidth;
    const w = result.modules * moduleWidth + quiet * 2;
    const h = Math.min(400, Math.max(40, Number(height) || 120));
    const bars = result.bits.split('').map((b, i) => (b === '1'
      ? `<rect x="${quiet + i * moduleWidth}" y="0" width="${moduleWidth}" height="${h}"/>` : '')).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 28}" viewBox="0 0 ${w} ${h + 28}"><rect width="100%" height="100%" fill="#ffffff"/><g fill="#000000">${bars}</g><text x="${w / 2}" y="${h + 20}" font-family="monospace" font-size="16" text-anchor="middle" fill="#000000">${result.digits}</text></svg>`;
  }, [result, height]);
  const download = (kind: 'svg' | 'png') => {
    if (!result) return;
    if (kind === 'svg') {
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      const a = document.createElement('a'); a.href = url; a.download = `barcode-${result.digits}.svg`; a.click();
      URL.revokeObjectURL(url); return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width * 3; canvas.height = img.height * 3;
      const ctx = canvas.getContext('2d'); if (!ctx) return;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `barcode-${result.digits}.png`; a.click();
        URL.revokeObjectURL(url);
      }, 'image/png');
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field">
          <label htmlFor="barcode-type">Barcode type</label>
          <select id="barcode-type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="ean13">EAN-13, retail products worldwide</option>
            <option value="upca">UPC-A, retail products in North America</option>
            <option value="ean8">EAN-8, small retail packs</option>
          </select>
        </div>
        <Field id="barcode-value" label="Number" type="text" value={value} onChange={setValue}
          hint="Leave off the last digit and the check digit is added for you." />
        <Field id="barcode-height" label="Bar height (pixels)" value={height} onChange={setHeight} />
      </div>
      <ErrorBox message={error} />
      {result && (
        <>
          <div className="field">
            <span className="muted">Preview, full number {result.digits}</span>
            <div dangerouslySetInnerHTML={{ __html: svg }} style={{ overflowX: 'auto', background: '#fff', padding: 12 }} />
          </div>
          <div className="tool-actions">
            <button type="button" className="btn" onClick={() => download('png')}>Download PNG</button>
            <button type="button" className="btn btn-ghost" onClick={() => download('svg')}>Download SVG</button>
          </div>
        </>
      )}
      <p className="muted">For your own stock labels this is ready to print. Selling in shops needs a GS1 company prefix for official numbers.</p>
    </div>
  );
}

/* ---------------- Invoice generator ---------------- */
type Row = { description: string; qty: string; rate: string };
export function InvoiceGenerator() {
  const [business, setBusiness] = useState('');
  const [client, setClient] = useState('');
  const [number, setNumber] = useState('INV-001');
  const [currency, setCurrency] = useState('PKR');
  const [rows, setRows] = useState<Row[]>([{ description: '', qty: '1', rate: '' }]);
  const [discountPercent, setDiscountPercent] = useState('');
  const [taxPercent, setTaxPercent] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [totals, error] = attempt(() => invoiceTotals(rows, { discountPercent, taxPercent, amountPaid }));
  const setRow = (i: number, k: keyof Row) => (v: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const downloadPdf = async () => {
    if (!totals) return;
    setBusy(true); setPdfError('');
    try {
      const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
      const doc = await PDFDocument.create();
      const page = doc.addPage([595, 842]);
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      const navy = rgb(0.05, 0.13, 0.28);
      let y = 790;
      const text = (s: string, x: number, size = 11, f = font) => page.drawText(s, { x, y, size, font: f, color: navy });
      text(business || 'Your business', 50, 18, bold); y -= 26;
      text(`Invoice ${number}`, 50, 12, bold);
      text(new Date().toLocaleDateString('en-GB'), 470, 11); y -= 30;
      text(`Billed to: ${client || 'Client'}`, 50); y -= 36;
      text('Description', 50, 11, bold); text('Qty', 360, 11, bold); text('Rate', 420, 11, bold); text('Amount', 490, 11, bold); y -= 8;
      page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1, color: navy }); y -= 20;
      for (const r of totals.rows) {
        text(r.description.slice(0, 52), 50); text(String(r.qty), 360);
        text(money(r.rate), 420); text(money(r.amount), 490); y -= 20;
      }
      y -= 10;
      const line = (label: string, value: number, f = font) => { text(label, 380, 11, f); text(`${currency} ${money(value)}`, 460, 11, f); y -= 20; };
      line('Subtotal', totals.subtotal);
      if (totals.discount) line(`Discount ${totals.discountPercent}%`, -totals.discount);
      if (totals.tax) line(`Tax ${totals.taxPercent}%`, totals.tax);
      line('Total', totals.total, bold);
      if (totals.paid) { line('Paid', totals.paid); if (totals.overpaid) line('Overpaid (refund due)', totals.overpaid, bold); else line('Balance due', totals.balance, bold); }
      y -= 24;
      text('Thank you for your business.', 50, 10);
      const bytes = await doc.save();
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.download = `${number || 'invoice'}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch { setPdfError('The PDF could not be created. Check the details and try again.'); }
    setBusy(false);
  };

  return (
    <div className="tool">
      <div className="field-row">
        <Field id="inv-business" label="Your business name" type="text" value={business} onChange={setBusiness} />
        <Field id="inv-client" label="Client name" type="text" value={client} onChange={setClient} />
        <Field id="inv-number" label="Invoice number" type="text" value={number} onChange={setNumber} />
        <div className="field">
          <label htmlFor="inv-currency">Currency</label>
          <select id="inv-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'INR'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      {rows.map((r, i) => (
        <div className="field-row" key={i}>
          <Field id={`inv-desc-${i}`} label={`Item ${i + 1} description`} type="text" value={r.description} onChange={setRow(i, 'description')} />
          <Field id={`inv-qty-${i}`} label="Quantity" value={r.qty} onChange={setRow(i, 'qty')} />
          <Field id={`inv-rate-${i}`} label="Rate" value={r.rate} onChange={setRow(i, 'rate')} />
          {rows.length > 1 && (
            <div className="field"><label htmlFor={`inv-remove-${i}`}>Remove</label>
              <button id={`inv-remove-${i}`} type="button" className="btn btn-ghost" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>Remove item {i + 1}</button></div>
          )}
        </div>
      ))}
      <div className="tool-actions">
        <button type="button" className="btn btn-ghost" onClick={() => setRows((rs) => [...rs, { description: '', qty: '1', rate: '' }])}>Add item</button>
      </div>
      <div className="field-row">
        <Field id="inv-discount" label="Discount (%) (optional)" value={discountPercent} onChange={setDiscountPercent} />
        <Field id="inv-tax" label="Tax (%) (optional)" value={taxPercent} onChange={setTaxPercent} />
        <Field id="inv-paid" label="Already paid (optional)" value={amountPaid} onChange={setAmountPaid} />
      </div>
      <ErrorBox message={pdfError || (rows.some((r) => r.description || r.rate) ? error : '')} />
      <OutputArea id="inv-output" label="Totals" rows={4} value={totals
        ? `Subtotal: ${currency} ${money(totals.subtotal)}\nDiscount: ${currency} ${money(totals.discount)}\nTax: ${currency} ${money(totals.tax)}\nTotal: ${currency} ${money(totals.total)}${totals.paid ? (totals.overpaid ? `\nOverpaid: ${currency} ${money(totals.overpaid)}` : `\nBalance due: ${currency} ${money(totals.balance)}`) : ''}` : ''} />
      <div className="tool-actions">
        <button type="button" className="btn" disabled={!totals || busy} onClick={downloadPdf}>{busy ? 'Creating PDF' : 'Download invoice PDF'}</button>
      </div>
    </div>
  );
}

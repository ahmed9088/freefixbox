// Logic for Zakat, Barcode and Invoice tools. Pure functions, unit tested.
const num = (v, label) => {
  const n = v === '' || v === undefined || v === null ? 0 : Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} must be a number of 0 or more.`);
  return n;
};
const round2 = (n) => Math.round(n * 100) / 100;

export function zakatCalc(o = {}) {
  const cash = num(o.cash, 'Cash and bank balance');
  const goldGrams = num(o.goldGrams, 'Gold weight');
  const goldPrice = num(o.goldPricePerGram, 'Gold price per gram');
  const silverGrams = num(o.silverGrams, 'Silver weight');
  const silverPrice = num(o.silverPricePerGram, 'Silver price per gram');
  const business = num(o.businessAssets, 'Business assets');
  const receivables = num(o.receivables, 'Money owed to you');
  const debts = num(o.debts, 'Debts you owe');
  const basis = o.nisabBasis === 'gold' ? 'gold' : 'silver';
  // Metal you own cannot be valued at zero just because its price box is
  // empty while the other metal sets the nisab.
  if (goldGrams > 0 && goldPrice <= 0) throw new Error("Enter today's gold price per gram, so the gold you own can be valued.");
  if (silverGrams > 0 && silverPrice <= 0) throw new Error("Enter today's silver price per gram, so the silver you own can be valued.");
  const goldValue = goldGrams * goldPrice;
  const silverValue = silverGrams * silverPrice;
  const totalAssets = cash + goldValue + silverValue + business + receivables;
  const netWealth = Math.max(0, totalAssets - debts);
  // Nisab thresholds: 87.48 g gold, 612.36 g silver.
  const nisab = basis === 'gold' ? 87.48 * goldPrice : 612.36 * silverPrice;
  if (nisab <= 0) throw new Error(`Enter today's ${basis} price per gram so the nisab can be worked out.`);
  const due = netWealth >= nisab;
  return {
    cash, goldValue: round2(goldValue), silverValue: round2(silverValue), business,
    receivables, debts, totalAssets: round2(totalAssets), netWealth: round2(netWealth),
    nisab: round2(nisab), nisabBasis: basis, due,
    zakat: due ? round2(netWealth * 0.025) : 0,
    shortfall: due ? 0 : round2(nisab - netWealth),
  };
}

const L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
const G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
const R = L.map((c) => c.split('').map((b) => (b === '1' ? '0' : '1')).join(''));
const PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

export function eanCheckDigit(digits) {
  // weights alternate 1,3 from the right for the body digits
  let sum = 0;
  const body = digits.split('').map(Number);
  body.forEach((d, i) => { sum += d * ((body.length - 1 - i) % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10;
}

export function barcodeEncode(value, type = 'ean13') {
  const digits = String(value ?? '').replace(/[\s-]/g, '');
  const sizes = { ean13: 13, upca: 12, ean8: 8 };
  const size = sizes[type];
  if (!size) throw new Error('Choose EAN-13, UPC-A or EAN-8.');
  if (!/^\d+$/.test(digits)) throw new Error('Retail barcodes use numbers only.');
  let full = digits;
  if (digits.length === size - 1) full = digits + eanCheckDigit(digits);
  else if (digits.length === size) {
    if (eanCheckDigit(digits.slice(0, -1)) !== Number(digits.at(-1))) {
      throw new Error(`The last digit should be ${eanCheckDigit(digits.slice(0, -1))}. Check the number and try again.`);
    }
  } else throw new Error(`Enter ${size - 1} digits and the check digit is added, or all ${size} digits.`);
  const d = full.split('').map(Number);
  let bits;
  if (type === 'ean13') {
    const left = d.slice(1, 7).map((n, i) => (PARITY[d[0]][i] === 'L' ? L[n] : G[n])).join('');
    const right = d.slice(7).map((n) => R[n]).join('');
    bits = `101${left}01010${right}101`;
  } else if (type === 'upca') {
    const left = d.slice(0, 6).map((n) => L[n]).join('');
    const right = d.slice(6).map((n) => R[n]).join('');
    bits = `101${left}01010${right}101`;
  } else {
    const left = d.slice(0, 4).map((n) => L[n]).join('');
    const right = d.slice(4).map((n) => R[n]).join('');
    bits = `101${left}01010${right}101`;
  }
  return { type, digits: full, bits, modules: bits.length };
}

// Invoice PDF page geometry, shared by the component that draws the PDF
// and the planner below so the two cannot drift apart. A4 portrait in
// points. Rows used to be drawn on one page however many there were, so
// items past roughly the thirtieth fell off the bottom of the page and
// the downloaded PDF silently lost them.
export const INVOICE_PDF_GEOMETRY = {
  width: 595, height: 842, margin: 50, topY: 790,
  rowHeight: 20, bottomY: 60, minRowY: 80,
  firstRowY: 670, continuationRowY: 730,
};

/**
 * Plan invoice PDF pages: how many item rows go on each page. The totals
 * block always sits under the last rows, so when the remaining rows fit
 * on one page but the totals would fall below the bottom margin, the
 * rows split across two pages instead of leaving totals alone on a page.
 */
export function invoicePdfPlan(rowCount, totalsLineCount = 0) {
  const g = INVOICE_PDF_GEOMETRY;
  const rows = Math.max(0, Math.floor(rowCount) || 0);
  // Lowest the last row may sit while totals still fit under it: one row
  // step down, a 10pt gap, the totals lines, a 24pt gap, then the
  // thank-you line at or above the bottom margin.
  const neededLastRowY = g.bottomY + 44
    + Math.max(0, totalsLineCount - 1) * g.rowHeight + g.rowHeight + 10;
  const pages = [];
  let remaining = rows;
  while (remaining > 0 || pages.length === 0) {
    const startY = pages.length === 0 ? g.firstRowY : g.continuationRowY;
    const capacity = Math.floor((startY - g.minRowY) / g.rowHeight) + 1;
    const capacityWithTotals = Math.max(
      1, Math.floor((startY - neededLastRowY) / g.rowHeight) + 1,
    );
    let take;
    if (remaining <= capacityWithTotals) take = remaining;
    else if (remaining <= capacity) take = Math.ceil(remaining / 2);
    else take = capacity;
    pages.push(take);
    remaining -= take;
    if (remaining <= 0) break;
  }
  return { pages, totalsPage: pages.length - 1 };
}

export function invoiceTotals(items = [], o = {}) {
  const rows = items.map((it, i) => {
    const qty = num(it.qty ?? 1, `Quantity on line ${i + 1}`);
    const rate = num(it.rate, `Rate on line ${i + 1}`);
    const description = String(it.description || '').trim();
    if (description && qty <= 0) throw new Error(`Quantity on line ${i + 1} must be more than zero.`);
    return { description, qty, rate, amount: round2(qty * rate) };
  }).filter((r) => r.description || r.amount > 0);
  if (!rows.length) throw new Error('Add at least one item with a description and rate.');
  const subtotal = round2(rows.reduce((s, r) => s + r.amount, 0));
  const discountPercent = num(o.discountPercent, 'Discount percent');
  if (discountPercent > 100) throw new Error('Discount cannot be more than 100 percent.');
  const discount = round2(subtotal * discountPercent / 100);
  const taxPercent = num(o.taxPercent, 'Tax percent');
  const tax = round2((subtotal - discount) * taxPercent / 100);
  const paid = num(o.amountPaid, 'Amount already paid');
  const total = round2(subtotal - discount + tax);
  return { rows, subtotal, discountPercent, discount, taxPercent, tax, total, paid, balance: round2(Math.max(0, total - paid)), overpaid: round2(Math.max(0, paid - total)) };
}

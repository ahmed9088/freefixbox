export function zakatCalc(o?: Record<string, string | number>): { cash: number; goldValue: number; silverValue: number; business: number; receivables: number; debts: number; totalAssets: number; netWealth: number; nisab: number; nisabBasis: string; due: boolean; zakat: number; shortfall: number };
export function eanCheckDigit(digits: string): number;
export function barcodeEncode(value: string, type?: string): { type: string; digits: string; bits: string; modules: number };
export const INVOICE_PDF_GEOMETRY: { width: number; height: number; margin: number; topY: number; rowHeight: number; bottomY: number; minRowY: number; firstRowY: number; continuationRowY: number };
export function invoicePdfPlan(rowCount: number, totalsLineCount?: number): { pages: number[]; totalsPage: number };
export function invoiceTotals(items?: { description?: string; qty?: string | number; rate?: string | number }[], o?: Record<string, string | number>): { rows: { description: string; qty: number; rate: number; amount: number }[]; subtotal: number; discountPercent: number; discount: number; taxPercent: number; tax: number; total: number; paid: number; balance: number; overpaid: number };

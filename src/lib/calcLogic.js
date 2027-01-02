// Pure calculator and student-tool logic for FreeFixBox.
// Framework-free plain JavaScript so scripts/test-tools.mjs can unit-test it
// directly with Node. Kept separate from toolLogic.js (text/dev/creator) so
// calculator work never has to touch those tools. No input leaves the browser.

const fail = (message) => { throw new Error(message); };
const num = (value, label) => {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(n)) {
    fail(`Enter a valid number for ${label}.`);
  }
  return n;
};
const round = (n, places = 2) => {
  const factor = 10 ** places;
  return Math.round((n + Number.EPSILON * Math.sign(n)) * factor) / factor;
};
const trimNum = (n, places = 4) => String(round(n, places));

/* ---------------- Percentage, GST and discount ---------------- */

export function percentageCalc(mode, a, b) {
  const x = num(a, 'the first number');
  const y = num(b, 'the second number');
  switch (mode) {
    case 'of': {
      const result = (x / 100) * y;
      return { result: round(result, 4), sentence: `${trimNum(x)}% of ${trimNum(y)} is ${trimNum(result)}.` };
    }
    case 'isWhatPercent': {
      if (y === 0) fail('The second number cannot be zero.');
      const result = (x / y) * 100;
      return { result: round(result, 4), sentence: `${trimNum(x)} is ${trimNum(result)}% of ${trimNum(y)}.` };
    }
    case 'change': {
      if (x === 0) fail('The starting number cannot be zero.');
      const result = ((y - x) / Math.abs(x)) * 100;
      const word = result > 0 ? 'increase' : result < 0 ? 'decrease' : 'change';
      return {
        result: round(result, 4),
        difference: round(y - x, 4),
        sentence: `From ${trimNum(x)} to ${trimNum(y)} is a ${trimNum(Math.abs(result))}% ${word} (difference ${trimNum(y - x)}).`,
      };
    }
    case 'increaseBy': {
      const result = x * (1 + y / 100);
      return { result: round(result, 4), difference: round(result - x, 4), sentence: `${trimNum(x)} increased by ${trimNum(y)}% is ${trimNum(result)}.` };
    }
    case 'decreaseBy': {
      const result = x * (1 - y / 100);
      return { result: round(result, 4), difference: round(result - x, 4), sentence: `${trimNum(x)} decreased by ${trimNum(y)}% is ${trimNum(result)}.` };
    }
    case 'difference': {
      // Percentage difference is symmetric: |x-y| divided by the average of
      // the two values. It is not the same as percentage change.
      const average = (Math.abs(x) + Math.abs(y)) / 2;
      if (average === 0) return { result: 0, difference: 0, sentence: 'Both numbers are zero, so the percentage difference is 0%.' };
      const result = (Math.abs(x - y) / average) * 100;
      return {
        result: round(result, 4),
        difference: round(Math.abs(x - y), 4),
        sentence: `The percentage difference between ${trimNum(x)} and ${trimNum(y)} is ${trimNum(result)}%.`,
      };
    }
    default:
      return fail('Choose a percentage calculation type.');
  }
}

/**
 * GST / sales tax.
 * mode 'exclusive' (alias 'add'): amount is before tax, tax is added on top.
 * mode 'inclusive' (alias 'remove'): amount already includes tax, so the
 * base is amount / (1 + rate/100), never amount minus rate% of the total.
 */
export function gstCalc(amount, rate, mode = 'exclusive') {
  const value = num(amount, 'the amount');
  const percent = num(rate, 'the GST / tax rate');
  if (value < 0) fail('The amount cannot be negative.');
  if (percent < 0 || percent > 100) fail('The GST / tax rate must be between 0 and 100 percent.');
  // CGST and SGST are halves of the rounded tax, so they always add back
  // up to the tax shown (rounding each half separately can lose a paisa).
  const splitTax = (tax) => {
    const roundedTax = round(tax);
    const cgst = round(roundedTax / 2);
    return { tax: roundedTax, cgst, sgst: round(roundedTax - cgst) };
  };
  if (mode === 'exclusive' || mode === 'add') {
    const tax = (value * percent) / 100;
    return {
      base: round(value), ...splitTax(tax), total: round(value + tax), rate: percent, mode: 'exclusive',
    };
  }
  if (mode === 'inclusive' || mode === 'remove') {
    const base = value / (1 + percent / 100);
    const tax = value - base;
    return {
      base: round(base), ...splitTax(tax), total: round(value), rate: percent, mode: 'inclusive',
    };
  }
  return fail('Choose whether the amount already includes tax or tax is added on top.');
}

/**
 * Stacked discounts are applied one after another (20% then 10% is 28% off,
 * not 30%), then an optional flat amount off, then tax on what is left.
 * discounts: array of percents (empty/blank entries are ignored).
 */
export function discountCalc({ price, discounts = [], flatOff = 0, taxRate = 0 } = {}) {
  const original = num(price, 'the original price');
  if (original < 0) fail('The price cannot be negative.');
  const percents = (Array.isArray(discounts) ? discounts : [discounts])
    .filter((d) => d !== '' && d !== null && d !== undefined)
    .map((d, i) => {
      const p = num(d, `discount ${i + 1}`);
      if (p < 0 || p > 100) fail('Each discount must be between 0 and 100 percent.');
      return p;
    });
  const flat = flatOff === '' || flatOff === null || flatOff === undefined ? 0 : num(flatOff, 'the flat amount off');
  const tax = taxRate === '' || taxRate === null || taxRate === undefined ? 0 : num(taxRate, 'the tax rate');
  if (flat < 0) fail('The flat amount off cannot be negative.');
  if (tax < 0 || tax > 100) fail('The tax rate must be between 0 and 100 percent.');

  let running = original;
  const steps = percents.map((p) => {
    const off = (running * p) / 100;
    running -= off;
    return { percent: p, off: round(off), priceAfter: round(running) };
  });
  const flatApplied = Math.min(flat, running);
  running -= flatApplied;
  const subtotal = running;
  const taxAmount = (subtotal * tax) / 100;
  const saving = original - subtotal;
  return {
    original: round(original),
    steps,
    flatOff: round(flatApplied),
    subtotal: round(subtotal),
    saving: round(saving),
    effectiveDiscountPercent: original === 0 ? 0 : round((saving / original) * 100, 4),
    taxRate: tax,
    tax: round(taxAmount),
    final: round(subtotal + taxAmount),
  };
}

/* ---------------- EMI with prepayment, and compound growth ---------------- */

/**
 * Loan EMI with optional extra monthly payment and one lump-sum prepayment.
 * strategy 'tenure': keep the EMI, finish sooner.
 * strategy 'emi': after the lump sum, spread the remaining balance over the
 *   remaining original months so the EMI drops (an extra monthly payment, if
 *   also set, still shortens the loan).
 * Interest is charged monthly on the outstanding balance; the lump sum is
 * applied at the end of its month, after that month's regular payment.
 */
export function emiCalc({
  principal, annualRate, months, extraMonthly = 0,
  lumpPrepayment = 0, lumpMonth = '', strategy = 'tenure',
} = {}) {
  const p = num(principal, 'the loan amount');
  const rate = num(annualRate, 'the yearly interest rate');
  const n = num(months, 'the repayment period');
  const extra = extraMonthly === '' || extraMonthly == null ? 0 : num(extraMonthly, 'the extra monthly payment');
  const lump = lumpPrepayment === '' || lumpPrepayment == null ? 0 : num(lumpPrepayment, 'the lump-sum prepayment');
  if (p <= 0) fail('The loan amount must be more than zero.');
  if (rate < 0 || rate > 100) fail('The yearly interest rate must be between 0 and 100 percent.');
  if (!Number.isInteger(n) || n < 1 || n > 600) fail('The repayment period must be a whole number of months between 1 and 600.');
  if (extra < 0) fail('The extra monthly payment cannot be negative.');
  if (lump < 0) fail('The lump-sum prepayment cannot be negative.');
  if (strategy !== 'tenure' && strategy !== 'emi') fail('Choose whether a prepayment reduces the tenure or the EMI.');
  let lumpAt = null;
  if (lump > 0) {
    lumpAt = num(lumpMonth, 'the month of the lump-sum prepayment');
    if (!Number.isInteger(lumpAt) || lumpAt < 1 || lumpAt > n) {
      fail(`The lump-sum prepayment month must be a whole month between 1 and ${n}.`);
    }
  }

  const r = rate / 1200;
  const emiFor = (balance, periods) => (r === 0
    ? balance / periods
    : (balance * r * (1 + r) ** periods) / ((1 + r) ** periods - 1));
  const monthly = emiFor(p, n);
  const baselineTotalInterest = monthly * n - p;

  let balance = p;
  let currentEmi = monthly;
  let totalPaid = 0;
  let totalInterest = 0;
  let lumpApplied = 0;
  let month = 0;
  while (balance > 0.005 && month < 1200) {
    month += 1;
    const interest = balance * r;
    totalInterest += interest;
    const due = balance + interest;
    const payment = Math.min(due, currentEmi + extra);
    totalPaid += payment;
    balance = due - payment;
    if (lumpAt === month && balance > 0) {
      lumpApplied = Math.min(lump, balance);
      balance -= lumpApplied;
      totalPaid += lumpApplied;
      if (strategy === 'emi' && balance > 0 && month < n) {
        currentEmi = emiFor(balance, n - month);
      }
    }
    if (payment <= interest && balance > 0 && extra === 0 && lumpApplied === 0) {
      fail('That EMI does not cover the monthly interest, so the loan would never be repaid.');
    }
  }
  if (balance > 0.005) fail('That repayment plan does not clear the loan. Increase the payment.');

  return {
    monthly: round(monthly),
    finalMonthly: round(currentEmi),
    months: n,
    monthsActual: month,
    monthsSaved: Math.max(0, n - month),
    totalPaid: round(totalPaid),
    totalInterest: round(totalInterest),
    baselineTotalPaid: round(monthly * n),
    baselineTotalInterest: round(baselineTotalInterest),
    interestSaved: round(baselineTotalInterest - totalInterest),
    extraMonthly: round(extra),
    lumpApplied: round(lumpApplied),
    lumpMonth: lumpAt,
    strategy,
  };
}

/**
 * Compound growth with a selectable compounding frequency and regular
 * contributions. Contributions are converted to an effective rate per
 * contribution period, i = (1 + r/n)^(n/c) - 1, so monthly deposits with
 * quarterly compounding (or any other mix) stay exact.
 * timing 'end': deposit at the end of each period (ordinary annuity).
 * timing 'beginning': deposit at the start (annuity due, one extra period
 * of growth on every deposit).
 * frequency: compounds per year (1, 2, 4, 12, 52, 365) or 'continuous'.
 */
export function compoundCalc({
  principal, annualRate, years, frequency = 12,
  contribution = 0, contributionsPerYear = 12, timing = 'end',
} = {}) {
  const p = num(principal, 'the starting amount');
  const ratePercent = num(annualRate, 'the yearly interest rate');
  const t = num(years, 'the number of years');
  const deposit = contribution === '' || contribution == null ? 0 : num(contribution, 'the regular contribution');
  const c = num(contributionsPerYear, 'contributions per year');
  if (p < 0) fail('The starting amount cannot be negative.');
  if (ratePercent <= -100 || ratePercent > 100) fail('The yearly interest rate must be above -100 and at most 100 percent.');
  if (t <= 0 || t > 100) fail('Years must be more than zero and at most 100.');
  if (deposit < 0) fail('The regular contribution cannot be negative.');
  if (![1, 2, 4, 12, 26, 52].includes(c)) fail('Choose how often you contribute: yearly, half-yearly, quarterly, monthly, fortnightly or weekly.');
  if (timing !== 'end' && timing !== 'beginning') fail('Choose whether contributions are made at the start or end of each period.');
  const continuous = frequency === 'continuous' || frequency === 0;
  const n = continuous ? null : num(frequency, 'compounds per year');
  if (!continuous && ![1, 2, 4, 12, 52, 365].includes(n)) {
    fail('Choose a compounding frequency: yearly, half-yearly, quarterly, monthly, weekly, daily or continuous.');
  }
  if (p === 0 && deposit === 0) fail('Enter a starting amount or a regular contribution.');

  const r = ratePercent / 100;
  const growth = continuous ? Math.exp(r * t) : (1 + r / n) ** (n * t);
  const effectiveAnnualRate = (continuous ? Math.exp(r) - 1 : (1 + r / n) ** n - 1) * 100;

  let contributionValue = 0;
  let periods = 0;
  if (deposit > 0) {
    periods = c * t;
    if (Math.abs(periods - Math.round(periods)) > 1e-9) {
      fail('With regular contributions, the years must make a whole number of contributions (for example 2.5 years of monthly deposits is 30 deposits, but 2.1 years is not whole).');
    }
    periods = Math.round(periods);
    const i = continuous ? Math.exp(r / c) - 1 : (1 + r / n) ** (n / c) - 1;
    contributionValue = i === 0
      ? deposit * periods
      : deposit * (((1 + i) ** periods - 1) / i) * (timing === 'beginning' ? 1 + i : 1);
  }
  const final = p * growth + contributionValue;
  const contributed = p + deposit * periods;
  return {
    final: round(final),
    contributed: round(contributed),
    interest: round(final - contributed),
    principalGrowth: round(p * growth),
    contributionValue: round(contributionValue),
    contributionCount: periods,
    effectiveAnnualRate: round(effectiveAnnualRate, 4),
    frequency: continuous ? 'continuous' : n,
    timing,
  };
}

/* ---------------- BMI ---------------- */

const WEIGHT_TO_KG = { kg: 1, lb: 0.45359237, stone: 6.35029318 };
const HEIGHT_TO_M = { cm: 0.01, m: 1, inch: 0.0254, foot: 0.3048 };

export function bmiCalc({ weight, weightUnit = 'kg', height, heightUnit = 'cm' } = {}) {
  const w = num(weight, 'your weight');
  const h = num(height, 'your height');
  if (!(weightUnit in WEIGHT_TO_KG)) fail('Choose a weight unit: kilograms, pounds or stone.');
  if (!(heightUnit in HEIGHT_TO_M)) fail('Choose a height unit: centimetres, metres, inches or feet.');
  if (w <= 0 || h <= 0) fail('Weight and height must be more than zero.');
  const kg = w * WEIGHT_TO_KG[weightUnit];
  const metres = h * HEIGHT_TO_M[heightUnit];
  if (metres < 0.3 || metres > 3) fail('That height looks out of range. Check the value and unit.');
  if (kg < 2 || kg > 1000) fail('That weight looks out of range. Check the value and unit.');
  const value = kg / metres ** 2;
  // WHO adult categories, decided on the unrounded value.
  const category = value < 16 ? 'Severe thinness'
    : value < 17 ? 'Moderate thinness'
      : value < 18.5 ? 'Mild thinness'
        : value < 25 ? 'Healthy weight'
          : value < 30 ? 'Overweight'
            : value < 35 ? 'Obese, class I'
              : value < 40 ? 'Obese, class II'
                : 'Obese, class III';
  const healthyLowKg = 18.5 * metres ** 2;
  const healthyHighKg = 25 * metres ** 2; // healthy is below 25
  return {
    bmi: round(value, 1),
    bmiRaw: round(value, 4),
    category,
    weightKg: round(kg, 2),
    heightM: round(metres, 4),
    healthyRangeKg: [round(healthyLowKg, 1), round(healthyHighKg, 1)],
    healthyRange: [
      round(healthyLowKg / WEIGHT_TO_KG[weightUnit], 1),
      round(healthyHighKg / WEIGHT_TO_KG[weightUnit], 1),
    ],
    weightUnit,
    bmiPrime: round(value / 25, 3),
  };
}

/* ---------------- Dates: exact age, difference, add/subtract ---------------- */

const DAY_MS = 86400000;

function parseDate(value, label) {
  if (!value) fail(`Choose ${label}.`);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) fail(`That ${label} could not be read. Use the date picker.`);
  const [, y, m, d] = match.map(Number);
  // Date.UTC maps years 0 to 99 onto 1900 to 1999, so set the year directly.
  const date = new Date(Date.UTC(2000, m - 1, d));
  date.setUTCFullYear(y);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    fail(`That ${label} is not a real calendar date.`);
  }
  return date;
}
const toIso = (date) => {
  const year = date.getUTCFullYear();
  const yyyy = year >= 0 && year <= 9999 ? String(year).padStart(4, '0') : String(year);
  return `${yyyy}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};
const weekdayOf = (date) => date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });

/**
 * Today's calendar date where the visitor is, as YYYY-MM-DD. Reading the
 * UTC fields instead put "today" a day behind for the first hours of the
 * local day east of UTC (until 5 AM in Pakistan), so an age or birthday
 * checked after midnight came out a day short.
 */
export function localDateIso(now = new Date()) {
  const year = now.getFullYear();
  const yyyy = year >= 0 && year <= 9999 ? String(year).padStart(4, '0') : String(year);
  return `${yyyy}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Add whole months, clamping the day to the end of a shorter month. */
function addMonthsClamped(date, months) {
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  // Build from 1 January so setting the year cannot roll 29 February into
  // March before the day is clamped to the target month.
  const utcDate = (y, m, d) => {
    const built = new Date(Date.UTC(2000, 0, 1));
    built.setUTCFullYear(y);
    built.setUTCMonth(m);
    built.setUTCDate(d);
    return built;
  };
  const lastDay = utcDate(year, month + 1, 0).getUTCDate();
  return utcDate(year, month, Math.min(date.getUTCDate(), lastDay));
}

/**
 * Calendar decomposition of start..end (start <= end) as whole years, then
 * whole months, then remaining days, using clamped month anchors. So
 * 31 Jan to 28 Feb is exactly 1 month, and a 29 Feb birthday falls on
 * 28 Feb in non-leap years.
 */
function decompose(start, end) {
  let years = end.getUTCFullYear() - start.getUTCFullYear();
  if (addMonthsClamped(start, years * 12) > end) years -= 1;
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12
    + (end.getUTCMonth() - start.getUTCMonth()) - years * 12;
  if (addMonthsClamped(start, years * 12 + months) > end) months -= 1;
  const anchor = addMonthsClamped(start, years * 12 + months);
  const days = Math.round((end - anchor) / DAY_MS);
  return { years, months, days };
}

export function ageCalc(dobValue, onValue) {
  const dob = parseDate(dobValue, 'your date of birth');
  const on = onValue
    ? parseDate(onValue, 'the date to calculate age on')
    : parseDate(localDateIso(), 'today');
  if (dob > on) fail('Date of birth cannot be after the date you are calculating age on.');
  const { years, months, days } = decompose(dob, on);
  const totalDays = Math.round((on - dob) / DAY_MS);
  let nextBirthday = addMonthsClamped(dob, (years + 1) * 12);
  if (nextBirthday <= on) nextBirthday = addMonthsClamped(dob, (years + 2) * 12);
  const isBirthday = addMonthsClamped(dob, years * 12).getTime() === on.getTime() && totalDays > 0;
  return {
    years, months, days,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    extraDays: totalDays % 7,
    totalMonths: years * 12 + months,
    bornWeekday: weekdayOf(dob),
    isBirthday,
    nextBirthday: toIso(nextBirthday),
    daysToNextBirthday: isBirthday ? 0 : Math.round((nextBirthday - on) / DAY_MS),
  };
}

export function dateDifferenceCalc(fromValue, toValue) {
  const from = parseDate(fromValue, 'the first date');
  const to = parseDate(toValue, 'the second date');
  const signedDays = Math.round((to - from) / DAY_MS);
  const [start, end] = signedDays >= 0 ? [from, to] : [to, from];
  const { years, months, days } = decompose(start, end);
  const totalDays = Math.abs(signedDays);
  // Weekdays (Mon-Fri) counting both the first and last day.
  let weekdaysInclusive = 0;
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const day = new Date(t).getUTCDay();
    if (day >= 1 && day <= 5) weekdaysInclusive += 1;
  }
  return {
    signedDays,
    days: totalDays,
    weeks: Math.floor(totalDays / 7),
    extraDays: totalDays % 7,
    years, months, remainingDays: days,
    direction: signedDays > 0 ? 'later' : signedDays < 0 ? 'earlier' : 'same day',
    weekdaysInclusive,
    fromWeekday: weekdayOf(from),
    toWeekday: weekdayOf(to),
  };
}

export function addSubtractDate(dateValue, amount, unit = 'days', operation = 'add') {
  const base = parseDate(dateValue, 'the starting date');
  const value = num(amount, 'how much to add or subtract');
  if (!Number.isInteger(value) || value < 0 || value > 100000) {
    fail('Enter a whole number between 0 and 100000.');
  }
  if (operation !== 'add' && operation !== 'subtract') fail('Choose add or subtract.');
  const sign = operation === 'add' ? 1 : -1;
  let result;
  if (unit === 'days') result = new Date(base.getTime() + sign * value * DAY_MS);
  else if (unit === 'weeks') result = new Date(base.getTime() + sign * value * 7 * DAY_MS);
  else if (unit === 'months') result = addMonthsClamped(base, sign * value);
  else if (unit === 'years') result = addMonthsClamped(base, sign * value * 12);
  else fail('Choose days, weeks, months or years.');
  return {
    date: toIso(result),
    weekday: weekdayOf(result),
    formatted: result.toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
    }),
    daysMoved: Math.round((result - base) / DAY_MS),
  };
}

/* ---------------- GPA scales and attendance targets ---------------- */

const LETTER_POINTS_4 = {
  'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7,
  'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': 0.7, F: 0,
};
export const GPA_SCALES = [4, 4.3, 5, 10];

function letterToPoints(letter, scale) {
  const key = String(letter).trim().toUpperCase();
  if (!(key in LETTER_POINTS_4)) fail(`"${letter}" is not a letter grade. Use A+, A, A-, B+, and so on down to F.`);
  const base = LETTER_POINTS_4[key];
  // On a 4.3 scale only A+ rises above the 4.0 table; a B is still 3.0.
  if (scale === 4) return base;
  if (scale === 4.3) return key === 'A+' ? 4.3 : base;
  // Weighted 5.0: every passing grade is one point above the 4.0 table.
  if (scale === 5) return base === 0 ? 0 : Math.min(5, base + 1);
  // 10 scale: proportional equivalent (B = 3/4 of the maximum = 7.5).
  return (base / 4) * scale;
}
function percentToLetter(percent) {
  if (percent >= 97) return 'A+';
  if (percent >= 93) return 'A';
  if (percent >= 90) return 'A-';
  if (percent >= 87) return 'B+';
  if (percent >= 83) return 'B';
  if (percent >= 80) return 'B-';
  if (percent >= 77) return 'C+';
  if (percent >= 73) return 'C';
  if (percent >= 70) return 'C-';
  if (percent >= 67) return 'D+';
  if (percent >= 63) return 'D';
  if (percent >= 60) return 'D-';
  return 'F';
}

/**
 * Weighted GPA on a 4.0, 4.3, 5.0 or 10 scale.
 * rows: [{ value, credits }] where value is grade points, a letter grade or
 * a percentage, according to inputType. Letter/percentage conversion is a
 * common guide only; the institution's own scale is the one that counts.
 */
export function gpaCalc(rows, { scale = 4, inputType = 'points' } = {}) {
  const max = num(scale, 'the GPA scale');
  if (!GPA_SCALES.includes(max)) fail('Choose a GPA scale: 4.0, 4.3, 5.0 or 10.');
  if (!['points', 'letter', 'percent'].includes(inputType)) fail('Choose whether you are entering grade points, letter grades or percentages.');
  let points = 0;
  let pointsOn4 = 0;
  let credits = 0;
  let subjects = 0;
  for (const [index, row] of (rows || []).entries()) {
    const raw = row?.value ?? row?.gradePoint ?? '';
    const rawCredits = row?.credits ?? '';
    if (String(raw).trim() === '' && String(rawCredits).trim() === '') continue;
    if (String(raw).trim() === '' || String(rawCredits).trim() === '') {
      fail(`Subject ${index + 1} needs both a grade and credit hours, or leave the whole row empty.`);
    }
    const cr = num(rawCredits, `subject ${index + 1} credit hours`);
    if (cr <= 0) fail('Credit hours must be more than zero.');
    let gp;
    let gpOn4;
    if (inputType === 'letter') {
      gp = letterToPoints(raw, max);
      gpOn4 = letterToPoints(raw, 4);
    } else if (inputType === 'percent') {
      const pct = num(raw, `subject ${index + 1} percentage`);
      if (pct < 0 || pct > 100) fail('Percentages must be between 0 and 100.');
      const letter = percentToLetter(pct);
      gp = letterToPoints(letter, max);
      gpOn4 = letterToPoints(letter, 4);
    } else {
      gp = num(raw, `subject ${index + 1} grade points`);
      if (gp < 0 || gp > max) fail(`Grade points on a ${max} scale must be between 0 and ${max}.`);
      gpOn4 = Math.min(4, (gp / max) * 4);
    }
    points += gp * cr;
    pointsOn4 += gpOn4 * cr;
    credits += cr;
    subjects += 1;
  }
  if (credits === 0) fail('Add at least one subject with a grade and credit hours.');
  const gpa = points / credits;
  const equivalentOn4 = pointsOn4 / credits;
  return {
    gpa: round(gpa, 3),
    scale: max,
    totalCredits: round(credits, 2),
    totalPoints: round(points, 2),
    subjects,
    percentEquivalent: round((equivalentOn4 / 4) * 100, 2),
    equivalentOn4: round(equivalentOn4, 3),
  };
}

/**
 * Attendance against a target, with an optional number of classes still to
 * come this term. classesNeeded = ceil((target*total - attended)/(1-target))
 * consecutive classes; canMiss = floor(attended/target - total).
 * A 100% target can never be recovered once a class has been missed, so
 * classesNeeded is null in that case rather than a misleading number.
 */
export function attendanceCalc({ attended, total, target = 75, remaining = '' } = {}) {
  const a = num(attended, 'classes attended');
  const t = num(total, 'total classes so far');
  const goal = num(target, 'the target percentage');
  if (!Number.isInteger(a) || !Number.isInteger(t)) fail('Classes attended and total classes must be whole numbers.');
  if (t <= 0) fail('Total classes so far must be more than zero.');
  if (a < 0 || a > t) fail('Attended classes cannot be below zero or more than total classes.');
  if (goal <= 0 || goal > 100) fail('The target must be more than 0 and at most 100 percent.');
  const ratio = goal / 100;
  const percent = (a / t) * 100;
  const onTrack = a / t >= ratio - 1e-12;
  let classesNeeded;
  let canMiss;
  if (goal === 100) {
    classesNeeded = a === t ? 0 : null;
    canMiss = 0;
  } else {
    classesNeeded = onTrack ? 0 : Math.max(0, Math.ceil((ratio * t - a) / (1 - ratio) - 1e-9));
    canMiss = onTrack ? Math.max(0, Math.floor(a / ratio - t + 1e-9)) : 0;
  }
  const result = {
    percent: round(percent, 2), target: goal, onTrack, classesNeeded, canMiss,
    attended: a, total: t, missed: t - a,
  };
  if (remaining !== '' && remaining !== null && remaining !== undefined) {
    const left = num(remaining, 'classes remaining');
    if (!Number.isInteger(left) || left < 0) fail('Classes remaining must be a whole number, zero or more.');
    const mustAttend = Math.max(0, Math.ceil(ratio * (t + left) - a - 1e-9));
    result.remaining = left;
    result.mustAttendOfRemaining = mustAttend;
    result.feasible = mustAttend <= left;
    result.canMissOfRemaining = result.feasible ? left - mustAttend : 0;
    result.maxPercent = round(((a + left) / (t + left)) * 100, 2);
    result.percentIfMissAll = round((a / (t + left)) * 100, 2);
  }
  return result;
}

/* ---------------- Unit converter categories ---------------- */

// Each unit maps to its factor in the category's base unit, so
// result = value * factor[from] / factor[to]. Factors are exact definitions
// where one exists (inch = 0.0254 m, pound = 0.45359237 kg, US gallon =
// 3.785411784 L, marla = 272.25 sq ft, kanal = 20 marla).
export const CALC_UNIT_GROUPS = {
  length: {
    label: 'Length', base: 'metre',
    units: {
      millimetre: 0.001, centimetre: 0.01, metre: 1, kilometre: 1000,
      inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344,
      'nautical mile': 1852,
    },
  },
  weight: {
    label: 'Weight / mass', base: 'kilogram',
    units: {
      milligram: 0.000001, gram: 0.001, kilogram: 1, tonne: 1000,
      ounce: 0.028349523125, pound: 0.45359237, stone: 6.35029318,
    },
  },
  volume: {
    label: 'Volume', base: 'litre',
    units: {
      millilitre: 0.001, litre: 1, 'cubic metre': 1000,
      teaspoon: 0.00492892159375, tablespoon: 0.01478676478125,
      'fluid ounce': 0.0295735295625, cup: 0.2365882365,
      pint: 0.473176473, quart: 0.946352946, 'gallon (US)': 3.785411784,
    },
  },
  area: {
    label: 'Area', base: 'square metre',
    units: {
      'square centimetre': 0.0001, 'square metre': 1, 'square kilometre': 1e6,
      'square inch': 0.00064516, 'square foot': 0.09290304, 'square yard': 0.83612736,
      marla: 25.29285264, kanal: 505.8570528, acre: 4046.8564224,
      hectare: 10000, 'square mile': 2589988.110336,
    },
  },
  speed: {
    label: 'Speed', base: 'metre per second',
    units: {
      'metre per second': 1, 'kilometre per hour': 1 / 3.6,
      'mile per hour': 0.44704, 'foot per second': 0.3048, knot: 1852 / 3600,
    },
  },
  data: {
    label: 'Data size', base: 'byte',
    units: {
      bit: 0.125, byte: 1, kilobyte: 1000, megabyte: 1e6, gigabyte: 1e9,
      terabyte: 1e12, petabyte: 1e15, kibibyte: 1024, mebibyte: 1048576,
      gibibyte: 1073741824, tebibyte: 1099511627776,
    },
  },
  time: {
    label: 'Time', base: 'second',
    units: {
      millisecond: 0.001, second: 1, minute: 60, hour: 3600, day: 86400,
      week: 604800, 'year (365 days)': 31536000,
    },
  },
  pressure: {
    label: 'Pressure', base: 'pascal',
    units: {
      pascal: 1, kilopascal: 1000, bar: 100000, atmosphere: 101325,
      psi: 6894.757293168, 'mmHg / torr': 133.322387415,
    },
  },
  energy: {
    label: 'Energy', base: 'joule',
    units: {
      joule: 1, kilojoule: 1000, calorie: 4.184, kilocalorie: 4184,
      'watt-hour': 3600, 'kilowatt-hour': 3600000, BTU: 1055.05585262,
    },
  },
  power: {
    label: 'Power', base: 'watt',
    units: { watt: 1, kilowatt: 1000, megawatt: 1e6, horsepower: 745.6998715822702 },
  },
  angle: {
    label: 'Angle', base: 'degree',
    units: {
      degree: 1, radian: 180 / Math.PI, gradian: 0.9,
      arcminute: 1 / 60, arcsecond: 1 / 3600, revolution: 360,
    },
  },
  temperature: {
    label: 'Temperature', base: 'celsius',
    units: { celsius: 1, fahrenheit: 1, kelvin: 1 },
  },
};

export function convertCalcUnit(group, from, to, value) {
  const g = CALC_UNIT_GROUPS[group];
  if (!g) fail('Choose a measurement category.');
  if (!(from in g.units) || !(to in g.units)) fail('Choose both units from the lists.');
  const v = num(value, 'the value');
  if (group === 'temperature') {
    const celsius = from === 'celsius' ? v
      : from === 'fahrenheit' ? ((v - 32) * 5) / 9
        : v - 273.15;
    if (celsius < -273.15 - 1e-9) fail('That is below absolute zero, so it cannot exist.');
    const result = to === 'celsius' ? celsius
      : to === 'fahrenheit' ? (celsius * 9) / 5 + 32
        : celsius + 273.15;
    return round(result, 6);
  }
  // Full precision; the UI formats for display.
  return (v * g.units[from]) / g.units[to];
}

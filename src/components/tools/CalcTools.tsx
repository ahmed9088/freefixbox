'use client';
import { useState } from 'react';
import { describeColor } from '@/lib/toolLogic';
import {
  CALC_UNIT_GROUPS, addSubtractDate, ageCalc, attendanceCalc, bmiCalc, compoundCalc,
  convertCalcUnit, dateDifferenceCalc, discountCalc, emiCalc, gpaCalc, gstCalc, percentageCalc,
} from '@/lib/calcLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plain = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 4 });

function NumField({ id, label, value, onChange, hint, min, max, step = 'any', placeholder }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  hint?: string; min?: number; max?: number; step?: string; placeholder?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} type="number" inputMode="decimal" autoComplete="off"
        value={value} min={min} max={max} step={step} placeholder={placeholder}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <span className="muted" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}

function SelectField({ id, label, value, onChange, children, hint }: {
  id: string; label: string; value: string; onChange: (v: string) => void;
  children: React.ReactNode; hint?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      {hint && <span className="muted" id={`${id}-hint`}>{hint}</span>}
    </div>
  );
}

/* ---------------- Percentage, GST and stacked discounts ---------------- */

const PCT_LABELS: Record<string, [string, string]> = {
  of: ['Percentage (%)', 'Of this number'],
  isWhatPercent: ['This number', 'Is what percent of'],
  change: ['Starting number', 'New number'],
  increaseBy: ['Starting number', 'Increase by (%)'],
  decreaseBy: ['Starting number', 'Decrease by (%)'],
  difference: ['First number', 'Second number'],
  gst: ['Amount', 'GST / sales tax rate (%)'],
  discount: ['Original price', 'First discount (%)'],
};

export function PercentageCalculator({ initialMode = 'of' }: { initialMode?: string; preset?: unknown } = {}) {
  const [mode, setMode] = useState(initialMode);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [secondDiscount, setSecondDiscount] = useState('');
  const [flatOff, setFlatOff] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [gstMode, setGstMode] = useState('exclusive');
  const ready = a !== '' && b !== '';
  const [text, error] = attempt(() => {
    if (!ready) return '';
    if (mode === 'gst') {
      const r = gstCalc(a, b, gstMode);
      return `Amount without tax: ${money(r.base)}\nGST / tax (${plain(r.rate)}%): ${money(r.tax)} (CGST ${money(r.cgst)} + SGST ${money(r.sgst)})\nTotal with tax: ${money(r.total)}`;
    }
    if (mode === 'discount') {
      const r = discountCalc({ price: a, discounts: [b, secondDiscount], flatOff, taxRate });
      const steps = r.steps.map((s, i) => `After discount ${i + 1} (${plain(s.percent)}% off, save ${money(s.off)}): ${money(s.priceAfter)}`);
      return [
        ...steps,
        ...(r.flatOff > 0 ? [`Flat amount off: ${money(r.flatOff)}`] : []),
        `Price after discounts: ${money(r.subtotal)} (you save ${money(r.saving)}, ${plain(r.effectiveDiscountPercent)}% in total)`,
        ...(r.taxRate > 0 ? [`Tax (${plain(r.taxRate)}% on the discounted price): ${money(r.tax)}`] : []),
        `Final price: ${money(r.final)}`,
      ].join('\n');
    }
    return percentageCalc(mode, a, b).sentence;
  });
  return (
    <div className="tool">
      <SelectField id="pct-mode" label="Calculation" value={mode} onChange={setMode}>
        <option value="of">What is X% of Y?</option>
        <option value="isWhatPercent">X is what percent of Y?</option>
        <option value="change">Percentage increase or decrease</option>
        <option value="increaseBy">Increase a number by X%</option>
        <option value="decreaseBy">Decrease a number by X%</option>
        <option value="difference">Percentage difference between two numbers</option>
        <option value="gst">GST / sales tax, inclusive or exclusive</option>
        <option value="discount">Discount, stacked discounts and tax</option>
      </SelectField>
      <div className="field-row">
        <NumField id="pct-a" label={PCT_LABELS[mode][0]} value={a} onChange={setA} />
        <NumField id="pct-b" label={PCT_LABELS[mode][1]} value={b} onChange={setB} />
        {mode === 'gst' && (
          <SelectField id="pct-gst-mode" label="Tax is" value={gstMode} onChange={setGstMode}>
            <option value="exclusive">Added on top of this amount (exclusive)</option>
            <option value="inclusive">Already included in this amount (inclusive)</option>
          </SelectField>
        )}
      </div>
      {mode === 'discount' && (
        <div className="field-row">
          <NumField id="pct-discount-2" label="Second discount (%) (optional)" value={secondDiscount} onChange={setSecondDiscount} hint="Applied after the first, so 20% then 10% is 28% off in total." />
          <NumField id="pct-flat-off" label="Flat amount off (optional)" value={flatOff} onChange={setFlatOff} />
          <NumField id="pct-tax-rate" label="Tax after discount (%) (optional)" value={taxRate} onChange={setTaxRate} />
        </div>
      )}
      {mode === 'difference' && <p className="muted">Percentage difference divides by the average of the two numbers, so the order does not matter. Use percentage change when one value is the starting point.</p>}
      <ErrorBox message={error} />
      <OutputArea id="pct-output" label="Answer" value={text ?? ''} rows={mode === 'discount' || mode === 'gst' ? 5 : 2} />
      <Actions
        copyText={text ?? ''}
        onReset={() => {
          setA(''); setB(''); setSecondDiscount(''); setFlatOff(''); setTaxRate('');
          setGstMode('exclusive'); setMode(initialMode);
        }}
      />
    </div>
  );
}

export function GstCalculator() {
  return <PercentageCalculator initialMode="gst" />;
}

export function DiscountCalculator() {
  return <PercentageCalculator initialMode="discount" />;
}

/* ---------------- Exact age, date difference, add / subtract ---------------- */

export function AgeCalculator({ initialMode = 'age' }: { initialMode?: string; preset?: unknown } = {}) {
  const [mode, setMode] = useState(initialMode);
  const [date1, setDate1] = useState('');
  const [date2, setDate2] = useState('');
  const [amount, setAmount] = useState('');
  const [unit, setUnit] = useState('days');
  const [operation, setOperation] = useState('add');
  const [text, error] = attempt(() => {
    if (mode === 'age') {
      if (!date1) return '';
      const r = ageCalc(date1, date2 || undefined);
      return [
        `Exact age: ${r.years} years, ${r.months} months and ${r.days} days`,
        `Total: ${r.totalDays.toLocaleString('en-US')} days (${r.totalWeeks.toLocaleString('en-US')} weeks and ${r.extraDays} days, ${r.totalMonths} whole months)`,
        `Born on a ${r.bornWeekday}`,
        r.isBirthday ? 'Happy birthday, it is today.' : `Next birthday: ${r.nextBirthday}, in ${r.daysToNextBirthday} day${r.daysToNextBirthday === 1 ? '' : 's'}`,
      ].join('\n');
    }
    if (mode === 'difference') {
      if (!date1 || !date2) return '';
      const r = dateDifferenceCalc(date1, date2);
      return [
        `${r.days.toLocaleString('en-US')} days between the two dates (second date is ${r.direction})`,
        `That is ${r.weeks} weeks and ${r.extraDays} days, or ${r.years} years, ${r.months} months and ${r.remainingDays} days`,
        `Weekdays counting both end dates: ${r.weekdaysInclusive}`,
        `${date1} is a ${r.fromWeekday}, ${date2} is a ${r.toWeekday}`,
      ].join('\n');
    }
    if (!date1 || amount === '') return '';
    const r = addSubtractDate(date1, amount, unit, operation);
    return `${operation === 'add' ? 'Adding' : 'Subtracting'} ${amount} ${unit} ${operation === 'add' ? 'to' : 'from'} ${date1} gives:\n${r.formatted} (${r.date})`;
  });
  return (
    <div className="tool">
      <SelectField id="age-mode" label="Calculation" value={mode} onChange={setMode}>
        <option value="age">Exact age from date of birth</option>
        <option value="difference">Difference between two dates</option>
        <option value="addSubtract">Add or subtract days, weeks, months or years</option>
      </SelectField>
      <div className="field-row">
        <div className="field">
          <label htmlFor="age-dob">{mode === 'age' ? 'Date of birth' : mode === 'difference' ? 'First date' : 'Starting date'}</label>
          <input id="age-dob" type="date" value={date1} onChange={(e) => setDate1(e.target.value)} />
        </div>
        {mode !== 'addSubtract' && (
          <div className="field">
            <label htmlFor="age-on">{mode === 'age' ? 'Age on this date (leave empty for today)' : 'Second date'}</label>
            <input id="age-on" type="date" value={date2} onChange={(e) => setDate2(e.target.value)} />
          </div>
        )}
        {mode === 'addSubtract' && (
          <>
            <SelectField id="age-operation" label="Operation" value={operation} onChange={setOperation}>
              <option value="add">Add</option>
              <option value="subtract">Subtract</option>
            </SelectField>
            <NumField id="age-amount" label="Amount" value={amount} onChange={setAmount} min={0} step="1" />
            <SelectField id="age-unit" label="Unit" value={unit} onChange={setUnit} hint="Adding months to 31 January lands on the last day of February.">
              <option value="days">Days</option>
              <option value="weeks">Weeks</option>
              <option value="months">Months</option>
              <option value="years">Years</option>
            </SelectField>
          </>
        )}
      </div>
      <ErrorBox message={error} />
      <OutputArea id="age-output" label="Result" value={text ?? ''} rows={4} />
      <Actions
        copyText={text ?? ''}
        onReset={() => {
          setDate1(''); setDate2(''); setAmount(''); setUnit('days');
          setOperation('add'); setMode(initialMode);
        }}
      />
    </div>
  );
}

export function DateDifferenceCalculator() {
  return <AgeCalculator initialMode="difference" />;
}

/* ---------------- BMI with units and WHO categories ---------------- */

export function BmiCalculator() {
  const [weight, setWeight] = useState('');
  const [weightUnit, setWeightUnit] = useState('kg');
  const [height, setHeight] = useState('');
  const [heightInches, setHeightInches] = useState('');
  const [heightUnit, setHeightUnit] = useState('cm');
  const ready = weight !== '' && height !== '' && (heightUnit !== 'ftin' || heightInches !== '');
  const [text, error] = attempt(() => {
    if (!ready) return '';
    const r = heightUnit === 'ftin'
      ? bmiCalc({ weight, weightUnit, height: Number(height) * 12 + Number(heightInches), heightUnit: 'inch' })
      : bmiCalc({ weight, weightUnit, height, heightUnit });
    const unitLabel = weightUnit === 'kg' ? 'kg' : weightUnit === 'lb' ? 'lb' : 'stone';
    return [
      `Your BMI is ${r.bmi} (${r.category}).`,
      `Healthy weight for your height: ${r.healthyRange[0]} to under ${r.healthyRange[1]} ${unitLabel}.`,
      `BMI prime: ${r.bmiPrime} (1.00 is the top of the healthy range).`,
      'BMI is a rough guide for adults only. It does not measure body fat, muscle or fitness.',
    ].join('\n');
  });
  return (
    <div className="tool">
      <div className="field-row">
        <NumField id="bmi-weight" label="Weight" value={weight} onChange={setWeight} min={0} />
        <SelectField id="bmi-weight-unit" label="Weight unit" value={weightUnit} onChange={setWeightUnit}>
          <option value="kg">Kilograms (kg)</option>
          <option value="lb">Pounds (lb)</option>
          <option value="stone">Stone</option>
        </SelectField>
        <NumField id="bmi-height" label={heightUnit === 'ftin' ? 'Height, feet part' : 'Height'} value={height} onChange={setHeight} min={0} />
        {heightUnit === 'ftin' && (
          <NumField id="bmi-height-inches" label="Height, inches part" value={heightInches} onChange={setHeightInches} min={0} max={11.99} />
        )}
        <SelectField id="bmi-height-unit" label="Height unit" value={heightUnit} onChange={setHeightUnit}>
          <option value="cm">Centimetres (cm)</option>
          <option value="m">Metres (m)</option>
          <option value="inch">Inches</option>
          <option value="ftin">Feet and inches</option>
        </SelectField>
      </div>
      <p className="muted">Adult categories: under 18.5 underweight, 18.5 to under 25 healthy, 25 to under 30 overweight, 30 and above obese (class I under 35, II under 40, III 40 and above).</p>
      <ErrorBox message={error} />
      <OutputArea id="bmi-output" label="Result" value={text ?? ''} rows={4} />
      <Actions
        copyText={text ?? ''}
        onReset={() => {
          setWeight(''); setHeight(''); setHeightInches('');
          setWeightUnit('kg'); setHeightUnit('cm');
        }}
      />
    </div>
  );
}

/* ---------------- EMI with prepayment, and compound growth ---------------- */

export function EmiCalculator({ initialMode = 'emi' }: { initialMode?: string; preset?: unknown } = {}) {
  const [mode, setMode] = useState(initialMode);
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [tenure, setTenure] = useState('');
  const [tenureUnit, setTenureUnit] = useState('months');
  const [extraMonthly, setExtraMonthly] = useState('');
  const [lump, setLump] = useState('');
  const [lumpMonth, setLumpMonth] = useState('');
  const [strategy, setStrategy] = useState('tenure');
  const [frequency, setFrequency] = useState('12');
  const [contribution, setContribution] = useState('');
  const [contributionsPerYear, setContributionsPerYear] = useState('12');
  const [timing, setTiming] = useState('end');

  const ready = amount !== '' && rate !== '' && tenure !== '';
  const [text, error] = attempt(() => {
    if (!ready) return '';
    if (mode === 'compound') {
      const years = tenureUnit === 'years' ? tenure : Number(tenure) / 12;
      const r = compoundCalc({
        principal: amount, annualRate: rate, years, frequency,
        contribution: contribution || 0, contributionsPerYear, timing,
      });
      return [
        `Final amount: ${money(r.final)}`,
        `You put in: ${money(r.contributed)}${r.contributionCount ? ` (including ${r.contributionCount} contributions)` : ''}`,
        `Interest earned: ${money(r.interest)}`,
        `Effective yearly rate after compounding: ${plain(r.effectiveAnnualRate)}%`,
        'Estimate only, not financial advice.',
      ].join('\n');
    }
    const months = tenureUnit === 'years' ? Number(tenure) * 12 : Number(tenure);
    if (!Number.isInteger(months)) throw new Error('The tenure must make a whole number of months.');
    const r = emiCalc({
      principal: amount, annualRate: rate, months,
      extraMonthly: extraMonthly || 0, lumpPrepayment: lump || 0, lumpMonth, strategy,
    });
    const lines = [
      `Monthly payment (EMI): ${money(r.monthly)}${r.finalMonthly !== r.monthly ? `, dropping to ${money(r.finalMonthly)} after the prepayment` : ''}`,
      `Loan cleared in ${r.monthsActual} months${r.monthsSaved > 0 ? ` (${r.monthsSaved} months sooner than the ${r.months} month tenure)` : ''}`,
      `Total you repay: ${money(r.totalPaid)}`,
      `Total interest: ${money(r.totalInterest)}`,
    ];
    if (r.interestSaved > 0) lines.push(`Prepayment saves you ${money(r.interestSaved)} in interest.`);
    if (Number(lump) > 0 && r.lumpApplied === 0) lines.push('Note: the loan is already cleared before that lump-sum month, so the lump sum is not needed.');
    else if (Number(lump) > 0 && r.lumpApplied < Number(lump)) lines.push(`Note: only ${money(r.lumpApplied)} of the lump sum is needed to clear the balance.`);
    return lines.join('\n');
  });

  return (
    <div className="tool">
      <SelectField id="emi-mode" label="Calculation" value={mode} onChange={setMode}>
        <option value="emi">Loan EMI, with prepayment options</option>
        <option value="compound">Compound growth and regular contributions</option>
      </SelectField>
      <div className="field-row">
        <NumField id="emi-amount" label={mode === 'emi' ? 'Loan amount' : 'Starting amount'} value={amount} onChange={setAmount} min={0} />
        <NumField id="emi-rate" label="Yearly interest rate (%)" value={rate} onChange={setRate} min={0} />
        <NumField id="emi-months" label={tenureUnit === 'years' ? 'Tenure (years)' : 'Tenure (months)'} value={tenure} onChange={setTenure} min={0} />
        <SelectField id="emi-tenure-unit" label="Tenure unit" value={tenureUnit} onChange={setTenureUnit}>
          <option value="months">Months</option>
          <option value="years">Years</option>
        </SelectField>
      </div>
      {mode === 'emi' ? (
        <div className="field-row">
          <NumField id="emi-extra" label="Extra payment every month (optional)" value={extraMonthly} onChange={setExtraMonthly} min={0} />
          <NumField id="emi-lump" label="One-time lump-sum prepayment (optional)" value={lump} onChange={setLump} min={0} />
          <NumField id="emi-lump-month" label="Lump sum paid in month number" value={lumpMonth} onChange={setLumpMonth} min={1} step="1" hint="Counted from the first EMI month." />
          <SelectField id="emi-strategy" label="After a lump sum" value={strategy} onChange={setStrategy}>
            <option value="tenure">Keep the EMI, finish sooner</option>
            <option value="emi">Keep the tenure, lower the EMI</option>
          </SelectField>
        </div>
      ) : (
        <div className="field-row">
          <SelectField id="emi-frequency" label="Interest compounds" value={frequency} onChange={setFrequency}>
            <option value="1">Yearly</option>
            <option value="2">Half-yearly</option>
            <option value="4">Quarterly</option>
            <option value="12">Monthly</option>
            <option value="52">Weekly</option>
            <option value="365">Daily</option>
            <option value="continuous">Continuously</option>
          </SelectField>
          <NumField id="emi-contribution" label="Regular contribution (optional)" value={contribution} onChange={setContribution} min={0} />
          <SelectField id="emi-contribution-frequency" label="Contribution every" value={contributionsPerYear} onChange={setContributionsPerYear}>
            <option value="12">Month</option>
            <option value="4">Quarter</option>
            <option value="2">Half year</option>
            <option value="1">Year</option>
            <option value="52">Week</option>
          </SelectField>
          <SelectField id="emi-timing" label="Contribution timing" value={timing} onChange={setTiming} hint="Start-of-period deposits earn one extra period of interest.">
            <option value="end">At the end of each period</option>
            <option value="beginning">At the start of each period</option>
          </SelectField>
        </div>
      )}
      <ErrorBox message={error} />
      <OutputArea id="emi-output" label={mode === 'emi' ? 'Repayment' : 'Growth'} value={text ?? ''} rows={5} />
      <Actions
        copyText={text ?? ''}
        onReset={() => {
          setAmount(''); setRate(''); setTenure(''); setTenureUnit('months');
          setExtraMonthly(''); setLump(''); setLumpMonth(''); setStrategy('tenure');
          setFrequency('12'); setContribution(''); setContributionsPerYear('12');
          setTiming('end'); setMode(initialMode);
        }}
      />
    </div>
  );
}

export function CompoundInterestCalculator() {
  return <EmiCalculator initialMode="compound" />;
}

/* ---------------- Unit converter ---------------- */

function formatConverted(n: number): string {
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs < 0.000001 || abs >= 1e15) return n.toExponential(6).replace(/\.?0+e/, 'e');
  return Number(n.toPrecision(10)).toLocaleString('en-US', { maximumFractionDigits: 10 });
}

export function UnitConverter() {
  const [group, setGroup] = useState('length');
  const [from, setFrom] = useState('kilometre');
  const [to, setTo] = useState('mile');
  const [value, setValue] = useState('');
  const units = Object.keys(CALC_UNIT_GROUPS[group].units);
  const changeGroup = (next: string) => {
    setGroup(next);
    const list = Object.keys(CALC_UNIT_GROUPS[next].units);
    setFrom(list[0]);
    setTo(list[1] ?? list[0]);
  };
  const [text, error] = attempt(() => {
    if (value === '') return '';
    const result = convertCalcUnit(group, from, to, value);
    const inverse = group === 'temperature' ? null : convertCalcUnit(group, to, from, 1);
    return `${value} ${from} = ${formatConverted(result)} ${to}`
      + (inverse !== null ? `\n1 ${to} = ${formatConverted(inverse)} ${from}` : '');
  });
  return (
    <div className="tool">
      <SelectField id="unit-group" label="Measurement category" value={group} onChange={changeGroup}>
        {Object.entries(CALC_UNIT_GROUPS).map(([key, g]) => (
          <option key={key} value={key}>{g.label}</option>
        ))}
      </SelectField>
      <div className="field-row">
        <NumField id="unit-value" label="Value" value={value} onChange={setValue} />
        <SelectField id="unit-from" label="From unit" value={from} onChange={setFrom}>
          {units.map((u) => <option key={u} value={u}>{u}</option>)}
        </SelectField>
        <SelectField id="unit-to" label="To unit" value={to} onChange={setTo}>
          {units.map((u) => <option key={u} value={u}>{u}</option>)}
        </SelectField>
      </div>
      <div className="tool-actions">
        <button
          type="button" className="btn btn-ghost" aria-label="Swap the from and to units"
          onClick={() => { setFrom(to); setTo(from); }}
        >
          Swap units
        </button>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="unit-output" label="Converted value" value={text ?? ''} rows={2} />
      <Actions
        copyText={text ?? ''}
        onReset={() => { setValue(''); setGroup('length'); setFrom('kilometre'); setTo('mile'); }}
      />
    </div>
  );
}

/* ---------------- GPA scales and attendance targets ---------------- */

type GpaRow = { value: string; credits: string };
const emptyRows = (): GpaRow[] => Array.from({ length: 5 }, () => ({ value: '', credits: '' }));

export function GpaCalculator({ initialMode = 'gpa' }: { initialMode?: string; preset?: unknown } = {}) {
  const [mode, setMode] = useState(initialMode);
  const [scale, setScale] = useState('4');
  const [inputType, setInputType] = useState('points');
  const [rows, setRows] = useState<GpaRow[]>(emptyRows);
  const [attended, setAttended] = useState('');
  const [total, setTotal] = useState('');
  const [target, setTarget] = useState('75');
  const [remaining, setRemaining] = useState('');

  const update = (index: number, key: keyof GpaRow, value: string) =>
    setRows((r) => r.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  const [text, error] = attempt(() => {
    if (mode === 'attendance') {
      if (attended === '' || total === '' || target === '') return '';
      const r = attendanceCalc({ attended, total, target, remaining });
      const lines = [
        `Attendance: ${plain(r.percent)}% (${r.attended} of ${r.total} classes, ${r.missed} missed)`,
      ];
      if (r.onTrack) {
        lines.push(`You are at or above your ${plain(r.target)}% target. You can miss ${r.canMiss} more class${r.canMiss === 1 ? '' : 'es'} in a row and stay at or above it.`);
      } else if (r.classesNeeded === null) {
        lines.push('A 100% target cannot be recovered once a class has been missed, no matter how many you attend now.');
      } else {
        lines.push(`Attend the next ${r.classesNeeded} class${r.classesNeeded === 1 ? '' : 'es'} in a row to reach ${plain(r.target)}%.`);
      }
      if (r.remaining !== undefined) {
        lines.push(r.feasible
          ? `Of the ${r.remaining} classes left, attend at least ${r.mustAttendOfRemaining} (you may miss ${r.canMissOfRemaining}). Best possible finish: ${plain(r.maxPercent ?? 0)}%.`
          : `Even attending all ${r.remaining} remaining classes only reaches ${plain(r.maxPercent ?? 0)}%, below the ${plain(r.target)}% target.`);
      }
      return lines.join('\n');
    }
    if (!rows.some((r) => r.value !== '' || r.credits !== '')) return '';
    const r = gpaCalc(rows, { scale, inputType });
    return [
      `Your GPA is ${r.gpa} on a ${plain(r.scale)} scale, across ${plain(r.totalCredits)} credit hours (${r.subjects} subjects).`,
      `Equivalent on a 4.0 scale: ${r.equivalentOn4}. Rough percentage equivalent: ${plain(r.percentEquivalent)}%.`,
    ].join('\n');
  });

  const gradeLabel = inputType === 'letter' ? 'letter grade' : inputType === 'percent' ? 'percentage' : `grade points (0 to ${scale})`;
  return (
    <div className="tool">
      <SelectField id="gpa-mode" label="Calculation" value={mode} onChange={setMode}>
        <option value="gpa">GPA by subject and credit hours</option>
        <option value="attendance">Attendance percentage and target</option>
      </SelectField>
      {mode === 'gpa' ? (
        <>
          <div className="field-row">
            <SelectField id="gpa-scale" label="GPA scale" value={scale} onChange={setScale}>
              <option value="4">4.0 scale</option>
              <option value="4.3">4.3 scale (A+ counts 4.3)</option>
              <option value="5">5.0 scale (weighted)</option>
              <option value="10">10 scale</option>
            </SelectField>
            <SelectField id="gpa-input-type" label="I will enter" value={inputType} onChange={setInputType} hint="Letter and percentage conversion is a common guide. Your institution's scale is the one that counts.">
              <option value="points">Grade points</option>
              <option value="letter">Letter grades (A+, B, C-)</option>
              <option value="percent">Percentages</option>
            </SelectField>
          </div>
          <p className="muted">Enter each subject&apos;s {gradeLabel} and credit hours. Leave unused rows empty.</p>
          {rows.map((row, i) => (
            <div className="field-row" key={i}>
              <div className="field">
                <label htmlFor={`gpa-gp-${i}`}>Subject {i + 1} {gradeLabel}</label>
                <input
                  id={`gpa-gp-${i}`}
                  type={inputType === 'letter' ? 'text' : 'number'}
                  inputMode={inputType === 'letter' ? 'text' : 'decimal'}
                  autoComplete="off"
                  min={inputType === 'points' ? 0 : undefined}
                  max={inputType === 'points' ? Number(scale) : inputType === 'percent' ? 100 : undefined}
                  step="any"
                  placeholder={inputType === 'letter' ? 'A-' : undefined}
                  value={row.value}
                  onChange={(e) => update(i, 'value', e.target.value)}
                />
              </div>
              <NumField id={`gpa-cr-${i}`} label={`Subject ${i + 1} credit hours`} value={row.credits} onChange={(v) => update(i, 'credits', v)} min={0} />
            </div>
          ))}
          <div className="tool-actions">
            <button type="button" className="btn btn-ghost" aria-label="Add another subject row" onClick={() => setRows((r) => [...r, { value: '', credits: '' }])}>
              Add another subject
            </button>
            {rows.length > 1 && (
              <button type="button" className="btn btn-ghost" aria-label="Remove the last subject row" onClick={() => setRows((r) => r.slice(0, -1))}>
                Remove last subject
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="field-row">
          <NumField id="att-attended" label="Classes attended" value={attended} onChange={setAttended} min={0} step="1" />
          <NumField id="att-total" label="Total classes so far" value={total} onChange={setTotal} min={0} step="1" />
          <NumField id="att-target" label="Target attendance (%)" value={target} onChange={setTarget} min={1} max={100} hint="Common targets are 75, 80, 85 or 90 percent." />
          <NumField id="att-remaining" label="Classes still to come (optional)" value={remaining} onChange={setRemaining} min={0} step="1" hint="Add this to see how many of the remaining classes you must attend." />
        </div>
      )}
      <ErrorBox message={error} />
      <OutputArea id="gpa-output" label={mode === 'gpa' ? 'Your GPA' : 'Your attendance'} value={text ?? ''} rows={3} />
      <Actions
        copyText={text ?? ''}
        onReset={() => {
          setRows(emptyRows()); setScale('4'); setInputType('points');
          setAttended(''); setTotal(''); setTarget('75'); setRemaining('');
          setMode(initialMode);
        }}
      />
    </div>
  );
}

export function AttendanceCalculator() {
  return <GpaCalculator initialMode="attendance" />;
}

/* ---------------- Colour (unchanged behaviour) ---------------- */

export function ColorConverter() {
  const [input, setInput] = useState('#0b7fc1');
  const [result, error] = attempt(() => (input.trim() ? describeColor(input) : null));
  const text = result ? `HEX: ${result.hex}\nRGB: ${result.rgb}\nHSL: ${result.hsl}` : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="color-input">Colour (HEX, RGB or HSL)</label>
          <input id="color-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="#0b7fc1" /></div>
        <div className="field"><label htmlFor="color-picker">Or pick one</label>
          {/* The native picker only accepts #rrggbb, so an 8-digit alpha hex
            is trimmed to its opaque part instead of falling back to black. */}
          <input id="color-picker" type="color" value={result?.hex.slice(0, 7) ?? '#0b7fc1'} onChange={(e) => setInput(e.target.value)} /></div>
      </div>
      {result && <div className="swatch" style={{ background: result.hex }} role="img" aria-label={`Colour preview of ${result.hex}`} />}
      <ErrorBox message={error} />
      <OutputArea id="color-output" label="Colour codes" value={text} rows={3} />
      <Actions copyText={text} onReset={() => setInput('#0b7fc1')} />
    </div>
  );
}

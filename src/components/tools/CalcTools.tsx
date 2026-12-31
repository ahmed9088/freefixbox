'use client';
import { useState } from 'react';
import {
  UNIT_GROUPS, ageFrom, bmi, convertTemperature, convertUnit, describeColor, emi, gpa, percentage,
} from '@/lib/toolLogic';
import { Actions, ErrorBox, OutputArea, attempt } from './shared';

const money = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

export function PercentageCalculator() {
  const [mode, setMode] = useState('of');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const labels: Record<string, [string, string]> = {
    of: ['Percentage (%)', 'Of this number'],
    isWhatPercent: ['This number', 'Is what percent of'],
    change: ['Starting number', 'New number'],
  };
  const ready = a !== '' && b !== '';
  const [result, error] = attempt(() => (ready ? percentage(mode, a, b) : null));
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="pct-mode">Calculation</label>
        <select id="pct-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="of">What is X% of Y?</option>
          <option value="isWhatPercent">X is what percent of Y?</option>
          <option value="change">Percentage increase or decrease</option>
        </select>
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="pct-a">{labels[mode][0]}</label><input id="pct-a" type="number" value={a} onChange={(e) => setA(e.target.value)} /></div>
        <div className="field"><label htmlFor="pct-b">{labels[mode][1]}</label><input id="pct-b" type="number" value={b} onChange={(e) => setB(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="pct-output" label="Answer" value={result ? `${result.sentence}` : ''} rows={2} />
      <Actions copyText={result?.sentence ?? ''} onReset={() => { setA(''); setB(''); setMode('of'); }} />
    </div>
  );
}

export function AgeCalculator() {
  const [dob, setDob] = useState('');
  const [on, setOn] = useState('');
  const [result, error] = attempt(() => (dob ? ageFrom(dob, on || undefined) : null));
  const text = result
    ? `Age: ${result.years} years, ${result.months} months and ${result.days} days\nTotal days lived: ${result.totalDays.toLocaleString('en-US')}\nTotal weeks: ${result.totalWeeks.toLocaleString('en-US')}\nNext birthday in: ${result.daysToNextBirthday} day${result.daysToNextBirthday === 1 ? '' : 's'}`
    : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="age-dob">Date of birth</label><input id="age-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} /></div>
        <div className="field"><label htmlFor="age-on">Age on this date (leave empty for today)</label><input id="age-on" type="date" value={on} onChange={(e) => setOn(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="age-output" label="Your age" value={text} rows={4} />
      <Actions copyText={text} onReset={() => { setDob(''); setOn(''); }} />
    </div>
  );
}

export function BmiCalculator() {
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const ready = weight !== '' && height !== '';
  const [result, error] = attempt(() => (ready ? bmi(weight, height) : null));
  const text = result
    ? `Your BMI is ${result.bmi} (${result.category}).\nA healthy weight for your height is roughly ${result.healthyRangeKg[0]} to ${result.healthyRangeKg[1]} kg.\nBMI is a rough guide only. It does not measure body fat or fitness.`
    : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="bmi-weight">Weight (kg)</label><input id="bmi-weight" type="number" min={1} value={weight} onChange={(e) => setWeight(e.target.value)} /></div>
        <div className="field"><label htmlFor="bmi-height">Height (cm)</label><input id="bmi-height" type="number" min={1} value={height} onChange={(e) => setHeight(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="bmi-output" label="Result" value={text} rows={3} />
      <Actions copyText={text} onReset={() => { setWeight(''); setHeight(''); }} />
    </div>
  );
}

export function EmiCalculator() {
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [months, setMonths] = useState('');
  const ready = amount !== '' && rate !== '' && months !== '';
  const [result, error] = attempt(() => (ready ? emi(amount, rate, months) : null));
  const text = result
    ? `Monthly payment (EMI): ${money(result.monthly)}\nTotal you repay: ${money(result.totalPaid)}\nTotal interest: ${money(result.totalInterest)}`
    : '';
  return (
    <div className="tool">
      <div className="field-row">
        <div className="field"><label htmlFor="emi-amount">Loan amount</label><input id="emi-amount" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div className="field"><label htmlFor="emi-rate">Yearly interest rate (%)</label><input id="emi-rate" type="number" min={0} step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
        <div className="field"><label htmlFor="emi-months">Months to repay</label><input id="emi-months" type="number" min={1} max={600} value={months} onChange={(e) => setMonths(e.target.value)} /></div>
      </div>
      <ErrorBox message={error} />
      <OutputArea id="emi-output" label="Repayment" value={text} rows={3} />
      <Actions copyText={text} onReset={() => { setAmount(''); setRate(''); setMonths(''); }} />
    </div>
  );
}

export function UnitConverter() {
  const [group, setGroup] = useState('length');
  const [from, setFrom] = useState('kilometre');
  const [to, setTo] = useState('mile');
  const [value, setValue] = useState('');
  const units = group === 'temperature' ? ['celsius', 'fahrenheit', 'kelvin'] : Object.keys(UNIT_GROUPS[group].units);
  const changeGroup = (next: string) => {
    setGroup(next);
    const list = next === 'temperature' ? ['celsius', 'fahrenheit', 'kelvin'] : Object.keys(UNIT_GROUPS[next].units);
    setFrom(list[0]); setTo(list[1] ?? list[0]);
  };
  const [result, error] = attempt(() => {
    if (value === '') return null;
    return group === 'temperature' ? convertTemperature(from, to, value) : convertUnit(group, from, to, value);
  });
  const text = result !== null && result !== undefined ? `${value} ${from} = ${result.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${to}` : '';
  return (
    <div className="tool">
      <div className="field">
        <label htmlFor="unit-group">Measurement</label>
        <select id="unit-group" value={group} onChange={(e) => changeGroup(e.target.value)}>
          {Object.entries(UNIT_GROUPS).map(([key, g]) => <option key={key} value={key}>{g.label}</option>)}
          <option value="temperature">Temperature</option>
        </select>
      </div>
      <div className="field-row">
        <div className="field"><label htmlFor="unit-value">Value</label><input id="unit-value" type="number" value={value} onChange={(e) => setValue(e.target.value)} /></div>
        <div className="field"><label htmlFor="unit-from">From</label>
          <select id="unit-from" value={from} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
        <div className="field"><label htmlFor="unit-to">To</label>
          <select id="unit-to" value={to} onChange={(e) => setTo(e.target.value)}>{units.map((u) => <option key={u} value={u}>{u}</option>)}</select></div>
      </div>
      <button type="button" className="btn btn-ghost" aria-label="Swap the two units" onClick={() => { setFrom(to); setTo(from); }}>Swap units</button>
      <ErrorBox message={error} />
      <OutputArea id="unit-output" label="Converted value" value={text} rows={2} />
      <Actions copyText={text} onReset={() => { setValue(''); changeGroup('length'); setFrom('kilometre'); setTo('mile'); }} />
    </div>
  );
}

export function GpaCalculator() {
  const [rows, setRows] = useState<{ gradePoint: string; credits: string }[]>(
    Array.from({ length: 5 }, () => ({ gradePoint: '', credits: '' })),
  );
  const update = (index: number, key: 'gradePoint' | 'credits', value: string) =>
    setRows((r) => r.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  const filled = rows.some((r) => r.gradePoint !== '' || r.credits !== '');
  const [result, error] = attempt(() => (filled ? gpa(rows) : null));
  const text = result ? `Your GPA is ${result.gpa.toFixed(2)} across ${result.totalCredits} credit hours.` : '';
  return (
    <div className="tool">
      <p className="muted">Enter each subject&apos;s grade points (0 to 4.0) and credit hours. Leave unused rows empty.</p>
      {rows.map((row, i) => (
        <div className="field-row" key={i}>
          <div className="field"><label htmlFor={`gpa-gp-${i}`}>Subject {i + 1} grade points</label>
            <input id={`gpa-gp-${i}`} type="number" min={0} max={4} step="0.01" value={row.gradePoint} onChange={(e) => update(i, 'gradePoint', e.target.value)} /></div>
          <div className="field"><label htmlFor={`gpa-cr-${i}`}>Subject {i + 1} credit hours</label>
            <input id={`gpa-cr-${i}`} type="number" min={1} value={row.credits} onChange={(e) => update(i, 'credits', e.target.value)} /></div>
        </div>
      ))}
      <button type="button" className="btn btn-ghost" onClick={() => setRows((r) => [...r, { gradePoint: '', credits: '' }])}>Add another subject</button>
      <ErrorBox message={error} />
      <OutputArea id="gpa-output" label="Your GPA" value={text} rows={2} />
      <Actions copyText={text} onReset={() => setRows(Array.from({ length: 5 }, () => ({ gradePoint: '', credits: '' })))} />
    </div>
  );
}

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
          <input id="color-picker" type="color" value={result?.hex ?? '#0b7fc1'} onChange={(e) => setInput(e.target.value)} /></div>
      </div>
      {result && <div className="swatch" style={{ background: result.hex }} role="img" aria-label={`Colour preview of ${result.hex}`} />}
      <ErrorBox message={error} />
      <OutputArea id="color-output" label="Colour codes" value={text} rows={3} />
      <Actions copyText={text} onReset={() => setInput('#0b7fc1')} />
    </div>
  );
}

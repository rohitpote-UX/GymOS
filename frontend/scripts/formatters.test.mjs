import test from 'node:test';
import assert from 'node:assert/strict';
import {
  money,
  formatCurrency,
  formatNumber,
  shortDate,
  formatDate,
  relativeDay,
  phoneDisplay,
} from '../src/lib/formatters.ts';

test('money & formatCurrency omit paise on whole numbers and use Latin digits in all languages', () => {
  assert.equal(money(1500, 'en'), '₹1,500');
  assert.equal(money(1500, 'hi'), '₹1,500');
  assert.equal(money(1500, 'mr'), '₹1,500');
  assert.equal(money(1500.5, 'en'), '₹1,500.50');
  assert.equal(money(1500.5, 'mr'), '₹1,500.50');
  assert.equal(formatCurrency(125000, 'mr'), '₹1,25,000');
  assert.equal(formatCurrency('1500.25', 'hi'), '₹1,500.25');
});

test('formatNumber always emits Latin digits with Indian grouping', () => {
  assert.equal(formatNumber(150000, 'en'), '1,50,000');
  assert.equal(formatNumber(150000, 'hi'), '1,50,000');
  assert.equal(formatNumber(150000, 'mr'), '1,50,000');
});

test('shortDate & formatDate omit current year and include past/future years cleanly with Latin digits', () => {
  const ref = new Date(2026, 11, 4); // 4 Dec 2026
  const sameYear = shortDate('2026-12-04', 'en', ref);
  assert.match(sameYear, /^4 Dec$/);

  const sameYearMr = shortDate('2026-12-04', 'mr', ref);
  assert.match(sameYearMr, /^4\s/);
  assert.doesNotMatch(sameYearMr, /2026/);
  assert.doesNotMatch(sameYearMr, /[०-९]/);

  const diffYear = shortDate('2025-12-04', 'en', ref);
  assert.match(diffYear, /2025/);

  const defaultFormatted = formatDate(`${new Date().getFullYear()}-05-10`, 'hi');
  assert.match(defaultFormatted, /^10\s/);
  assert.doesNotMatch(defaultFormatted, /[०-९]/);
});

test('relativeDay handles Today, Tomorrow, In N days, and N days ago in en/hi/mr', () => {
  const ref = new Date(2026, 11, 4); // 4 Dec 2026
  assert.equal(relativeDay('2026-12-04', 'en', ref), 'Today');
  assert.equal(relativeDay('2026-12-05', 'en', ref), 'Tomorrow');
  assert.equal(relativeDay('2026-12-07', 'en', ref), 'In 3 days');
  assert.equal(relativeDay('2026-12-01', 'en', ref), '3 days ago');

  assert.equal(relativeDay('2026-12-04', 'mr', ref), 'आज');
  assert.equal(relativeDay('2026-12-05', 'mr', ref), 'उद्या');
  assert.equal(relativeDay('2026-12-07', 'mr', ref), '3 दिवसांत');
  assert.equal(relativeDay('2026-12-01', 'hi', ref), '3 दिन पहले');
});

test('phoneDisplay formats 10-digit Indian numbers as 5+5', () => {
  assert.equal(phoneDisplay('9820012345'), '98200 12345');
  assert.equal(phoneDisplay('+91-9820012345'), '98200 12345');
  assert.equal(phoneDisplay('09820012345'), '98200 12345');
});

/**
 * Indian number & currency formatting helpers.
 * Formats numbers using en-IN grouping (e.g., ₹1,25,450.00).
 */

export function formatINR(
  amount: number,
  options: {
    decimals?: number;
    compact?: boolean;
    currency?: 'INR' | 'USD' | 'EUR';
    showSign?: boolean;
  } = {}
): string {
  const {
    decimals = 0,
    compact = false,
    currency = 'INR',
    showSign = false,
  } = options;

  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const absAmount = Math.abs(safeAmount);
  const sign = showSign ? (safeAmount > 0 ? '+' : safeAmount < 0 ? '-' : '') : safeAmount < 0 ? '-' : '';

  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';

  if (compact && currency === 'INR') {
    if (absAmount >= 10_000_000) {
      return `${sign}${symbol}${(absAmount / 10_000_000).toFixed(2)} Cr`;
    }
    if (absAmount >= 100_000) {
      return `${sign}${symbol}${(absAmount / 100_000).toFixed(2)} L`;
    }
    if (absAmount >= 1_000) {
      return `${sign}${symbol}${(absAmount / 1_000).toFixed(1)}k`;
    }
  }

  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absAmount);

  return `${sign}${symbol}${formatted}`;
}

export function formatIndianNumber(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatPercent(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals)}%`;
}

export function clamp(num: number, min: number, max: number): number {
  return Math.min(Math.max(num, min), max);
}


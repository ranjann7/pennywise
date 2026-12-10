const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function toIsoDate(year: number, monthIndex: number, day: number): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return null;
  const d = new Date(fullYear, monthIndex, day);
  if (
    d.getFullYear() !== fullYear ||
    d.getMonth() !== monthIndex ||
    d.getDate() !== day
  ) {
    return null;
  }
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${fullYear}-${mm}-${dd}`;
}

/**
 * Parses common Indian bank date formats into YYYY-MM-DD.
 * Returns null if the input cannot be reliably parsed (never invents a date).
 */
export function parseFlexibleDate(raw: string): string | null {
  if (!raw) return null;
  const cleaned = raw.trim();

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = cleaned.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    return toIsoDate(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  // DD-MMM-YYYY or DD MMM YYYY or DD-MMM-YY (e.g., 10-Dec-2026, 09 Dec 26)
  const textMonthMatch = cleaned.match(
    /\b(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s,]?(\d{2,4})\b/
  );
  if (textMonthMatch) {
    const day = Number(textMonthMatch[1]);
    const monthKey = textMonthMatch[2].toLowerCase();
    const year = Number(textMonthMatch[3]);
    if (monthKey in MONTHS) {
      return toIsoDate(year, MONTHS[monthKey], day);
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YY (Indian standard DD/MM)
  const dmyMatch = cleaned.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // If second > 12, handle MM/DD gracefully; otherwise prefer Indian DD/MM
    if (second > 12 && first <= 12) {
      return toIsoDate(year, first - 1, second);
    }
    return toIsoDate(year, second - 1, first);
  }

  return null;
}

export function extractTimeFromText(text: string): string | undefined {
  const match = text.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?\b/i);
  if (!match) return undefined;
  let hours = Number(match[1]);
  const minutes = match[2];
  const meridiem = match[3]?.toUpperCase();
  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;
  if (hours > 23 || Number(minutes) > 59) return undefined;
  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

export function parseIndianAmount(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  }
  if (!raw) return null;
  const str = String(raw).trim();
  if (!str) return null;
  const cleaned = str
    .replace(/(?:rs\.?|inr|₹)/gi, '')
    .replace(/[,\s]/g, '')
    .replace(/^\((.+)\)$/, '-$1')
    .replace(/(?:cr|dr)\.?$/i, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num === 0) return null;
  return Math.round(Math.abs(num) * 100) / 100;
}


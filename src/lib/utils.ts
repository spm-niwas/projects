import DOMPurify from 'dompurify';
import type { PortalItem } from '../types/portal';

export function emailToDocId(email: string): string {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

export function generateId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const rand = Math.random().toString(36).slice(2, 7);
  return `${cleanPrefix}_${Date.now()}_${rand}`;
}

export function formatNowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatTodayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatDateDDMMYY(rawInput: string | undefined | null, includeTime = false): string {
  const str = String(rawInput || '').trim();
  if (!str) return '';
  const [datePart, timePart] = str.split(' ');
  let formattedDate = datePart;
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const [yyyy, mm, dd] = datePart.split('-');
    formattedDate = `${dd}-${mm}-${yyyy.slice(-2)}`;
  } else {
    const parsed = new Date(datePart);
    if (!isNaN(parsed.getTime())) {
      const dd = String(parsed.getDate()).padStart(2, '0');
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const yy = String(parsed.getFullYear()).slice(-2);
      formattedDate = `${dd}-${mm}-${yy}`;
    }
  }
  if (includeTime && timePart) {
    return `${formattedDate} ${timePart}`;
  }
  return formattedDate;
}

export function capitalizeFirstLetter(str: string): string {
  const s = String(str || '');
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function capitalizeWordsFirstLetter(str: string): string {
  return String(str || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatNameFirstLettersLive(str: string): string {
  return String(str || '').replace(/(^|\s)\S/g, (ch) => ch.toUpperCase());
}

const KNOWN_NON_GOOGLE_DOMAINS = new Set([
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.co.uk',
  'yahoo.in',
  'ymail.com',
  'rocketmail.com',
  'outlook.com',
  'hotmail.com',
  'hotmail.co.uk',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'zoho.com',
  'zohomail.in',
  'rediffmail.com',
  'yandex.com',
  'yandex.ru',
  'gmx.com',
  'gmx.net',
  'mail.com',
  'tutanota.com',
  'tuta.io',
  'fastmail.com',
]);

export function classifyGoogleEmailDomain(
  email: string
): 'invalid-format' | 'google-direct' | 'non-google' | 'custom-domain' {
  const clean = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return 'invalid-format';
  }
  const domain = clean.split('@')[1] || '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return 'google-direct';
  }
  if (KNOWN_NON_GOOGLE_DOMAINS.has(domain)) {
    return 'non-google';
  }
  return 'custom-domain';
}

export function stripHtmlTagsToPlainText(html: string): string {
  if (!html) return '';
  const tmp = document.createElement('div');
  tmp.innerHTML = DOMPurify.sanitize(String(html));
  return (tmp.textContent || tmp.innerText || '').replace(/\s+/g, ' ').trim();
}

export function sanitizeRichHtml(html: string): string {
  return DOMPurify.sanitize(String(html || ''), {
    ALLOWED_TAGS: ['b', 'strong', 'i', 'em', 'ol', 'ul', 'li', 'p', 'br', 'div'],
    ALLOWED_ATTR: [],
  });
}

export function sanitizeDocxHtml(html: string): string {
  return DOMPurify.sanitize(String(html || ''), {
    ALLOWED_TAGS: [
      'h1', 'h2', 'h3', 'h4', 'p', 'br', 'b', 'strong', 'i', 'em', 'u',
      'ol', 'ul', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'blockquote',
    ],
    ALLOWED_ATTR: ['colspan', 'rowspan'],
  });
}

export function countWords(text: string): number {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function enforceWordLimitText(value: string, maxWords: number): string {
  const matches = value.match(/\S+/g);
  if (!matches) return value;

  if (matches.length > maxWords) {
    let wordCount = 0;
    let cutoffIndex = value.length;
    const regex = /\S+/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(value)) !== null) {
      wordCount += 1;
      if (wordCount === maxWords) {
        cutoffIndex = match.index + match[0].length;
        break;
      }
    }
    return value.slice(0, cutoffIndex);
  }
  if (matches.length === maxWords && /\s$/.test(value)) {
    return value.replace(/\s+$/, '');
  }
  return value;
}

export function formatRelativeDueLabel(
  dueDateStr: string | undefined,
  status: string | undefined
): { text: string; cls: string } {
  if (status === 'Completed') return { text: 'Completed', cls: 'text-emerald-700' };
  if (status === 'Abandoned') return { text: 'Abandoned', cls: 'text-rose-600' };
  const cleanDate = String(dueDateStr || '').split(' ')[0];
  if (!cleanDate) return { text: 'No deadline', cls: 'text-slate-400' };
  const parsed = new Date(`${cleanDate}T00:00:00`);
  if (isNaN(parsed.getTime())) {
    return { text: `Due ${formatDateDDMMYY(cleanDate)}`, cls: 'text-slate-700' };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      text: `Overdue by ${overdueDays} ${overdueDays === 1 ? 'day' : 'days'}`,
      cls: 'text-rose-600',
    };
  }
  if (diffDays === 0) return { text: 'Due today', cls: 'text-amber-700' };
  if (diffDays === 1) return { text: 'Due tomorrow', cls: 'text-amber-700' };
  return { text: `Due in ${diffDays} days`, cls: 'text-slate-800' };
}

export function formatRelativeLastChangedLabel(rawTimestamp: string | undefined): string {
  const cleanDate = String(rawTimestamp || '').split(' ')[0];
  const parsed = new Date(`${cleanDate}T00:00:00`);
  if (isNaN(parsed.getTime())) return 'Last changed recently';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.max(0, Math.round((today.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Last changed today';
  if (diffDays === 1) return 'Last changed 1 day back';
  return `Last changed ${diffDays} days back`;
}

export function getItemCreatedTimestamp(item: PortalItem): string {
  if (item.createdDate) return String(item.createdDate);
  const firstHistory =
    Array.isArray(item.history) && item.history.length > 0 ? item.history[0].timestamp : '';
  return String(firstHistory || item.lastChanged || '9999-12-31');
}

export function getTaskAgeDays(item: PortalItem): number {
  const raw = getItemCreatedTimestamp(item).split(' ')[0];
  const parsed = new Date(`${raw}T00:00:00`);
  if (isNaN(parsed.getTime())) return 0;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((today.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24)));
}

export function formatLastLoginUsageDisplay(rawDateStr: string | undefined): {
  firstLine: string;
  secondLine: string;
} {
  const dateStr = String(rawDateStr || '').split(' ')[0];
  if (!dateStr) {
    return { firstLine: 'Never logged in', secondLine: '—' };
  }
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (isNaN(parsed.getTime())) {
    return { firstLine: '0 days', secondLine: formatDateDDMMYY(dateStr) };
  }
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = Math.max(0, todayMidnight.getTime() - parsed.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const daysText = diffDays === 1 ? '1 day' : `${diffDays} days`;
  const formattedDate = formatDateDDMMYY(dateStr);
  return {
    firstLine: daysText,
    secondLine: `Last active on ${formattedDate}`,
  };
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const url = String(rawUrl || '').trim();
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /\/document\/d\/([a-zA-Z0-9_-]+)/,
    /\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/,
    /\/presentation\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
  ];
  for (const re of patterns) {
    const match = url.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function extractGoogleDriveFolderId(input: string): string {
  const trimmed = String(input || '').trim();
  const match = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match?.[1]) return match[1];
  const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParam?.[1]) return idParam[1];
  return trimmed;
}

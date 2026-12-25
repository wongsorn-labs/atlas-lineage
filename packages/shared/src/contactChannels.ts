// How to reach a person: phone numbers, emails and social accounts, as many of each as needed.

export const CONTACT_CHANNEL_TYPES = [
  'phone', 'email', 'line', 'facebook', 'instagram', 'x', 'tiktok', 'youtube', 'linkedin', 'whatsapp', 'telegram', 'website', 'other',
] as const;
export type ContactChannelType = (typeof CONTACT_CHANNEL_TYPES)[number];

export interface ContactChannel {
  type: ContactChannelType;
  /** A number, an address, an account name or a link, as the user wrote it. */
  value: string;
  /** Tells several of one type apart, such as "work". */
  label: string | null;
}

export const CONTACT_CHANNELS_MAX = 30;
export const CONTACT_VALUE_MAX = 200;
export const CONTACT_LABEL_MAX = 40;
export const JOB_TITLE_MAX = 120;

const PROFILE_URL: Partial<Record<ContactChannelType, (account: string) => string>> = {
  facebook: (a) => `https://www.facebook.com/${a}`,
  instagram: (a) => `https://www.instagram.com/${a}`,
  x: (a) => `https://x.com/${a}`,
  tiktok: (a) => `https://www.tiktok.com/@${a}`,
  youtube: (a) => `https://www.youtube.com/@${a}`,
  linkedin: (a) => `https://www.linkedin.com/in/${a}`,
  telegram: (a) => `https://t.me/${a}`,
};

function webUrl(text: string): string | null {
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

/** The link that opens a contact, or null when it can only be read, such as a Facebook display name. */
export function contactHref({ type, value }: Pick<ContactChannel, 'type' | 'value'>): string | null {
  const text = value.trim();
  if (type === 'phone') {
    const number = text.replace(/[\s().-]/g, '');
    return /^[+*#]?\d{3,}$/.test(number) ? `tel:${number}` : null;
  }
  if (type === 'email') return /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(text) ? `mailto:${text}` : null;

  // Only web links are ever opened: the value is someone's input, so "javascript:" must not become a link.
  if (/^https?:\/\//i.test(text)) return webUrl(text);
  if (/^[\w-]+(\.[\w-]+)+\/\S/.test(text)) return webUrl(`https://${text}`);
  if (type === 'website') return /^[^\s/@:]+\.[^\s/@:]+\/?$/.test(text) ? webUrl(`https://${text}`) : null;
  if (type === 'whatsapp') {
    // wa.me needs the country code, so a local number cannot be linked.
    const number = text.replace(/[\s().-]/g, '');
    return /^\+\d{6,}$/.test(number) ? `https://wa.me/${number.slice(1)}` : null;
  }

  const account = text.replace(/^@/, '');
  if (!/^[\w.-]+$/.test(account)) return null;
  // An official LINE account keeps its "@"; a personal LINE ID is marked with "~".
  if (type === 'line') return `https://line.me/R/ti/p/${text.startsWith('@') ? '%40' : '~'}${account}`;
  return PROFILE_URL[type]?.(account) ?? null;
}

/** Digits only, with Thailand's +66 written as the leading 0 people search by. */
function phoneDigits(text: string): string {
  return text.replace(/^\s*\+66[\s-]*0?/, '0').replace(/\D/g, '');
}

/** Whether `query` is a phone number, or part of one, that `value` contains however either is spaced. */
export function phoneMatches(value: string, query: string): boolean {
  if (!/^[\d\s()+.-]+$/.test(query)) return false;
  const digits = phoneDigits(query);
  return digits.length >= 3 && phoneDigits(value).includes(digits);
}

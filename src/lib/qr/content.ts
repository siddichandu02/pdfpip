/** What a QR code can hold here. */
export type QrKind = 'link' | 'text' | 'wifi';
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface QrContent {
  kind: QrKind;
  link: string;
  text: string;
  wifi: { name: string; password: string; security: WifiSecurity; hidden: boolean };
}

export const EMPTY_CONTENT: QrContent = {
  kind: 'link',
  link: '',
  text: '',
  wifi: { name: '', password: '', security: 'WPA', hidden: false },
};

/** "example.com/menu" becomes "https://example.com/menu"; links with a scheme stay as they are. */
export function fullLink(raw: string): string {
  const link = raw.trim();
  if (!link) return '';
  // "localhost:3000" and "example.com:8080" have a port, not a scheme.
  if (/^[a-z][a-z0-9+-]*:(?!\d)/i.test(link)) return link;
  return `https://${link.replace(/^\/+/, '')}`;
}

/** Phones read these five as punctuation unless they are escaped. */
const escapeWifi = (s: string) => s.replace(/([\\;,":])/g, '\\$1');

/** The exact words stored in the code, or an empty string when there is nothing to store yet. */
export function payloadOf(content: QrContent): string {
  if (content.kind === 'link') return fullLink(content.link);
  if (content.kind === 'text') return content.text.trim() ? content.text : '';
  const { name, password, security, hidden } = content.wifi;
  if (!name) return '';
  const open = security === 'nopass';
  return `WIFI:T:${security};S:${escapeWifi(name)};${
    open ? '' : `P:${escapeWifi(password)};`
  }${hidden ? 'H:true;' : ''};`;
}

/** What still has to be fixed before the code is any use; the panel puts it into words. */
export type ContentProblem = 'spaces' | 'notFull' | 'notLink' | 'needPassword' | 'shortPassword';

export function contentProblem(content: QrContent): ContentProblem | null {
  if (content.kind === 'link') {
    const link = fullLink(content.link);
    if (!link) return null;
    if (/\s/.test(link)) return 'spaces';
    if (/^https?:/i.test(link)) {
      try {
        const { hostname } = new URL(link);
        if (!hostname.includes('.') && hostname !== 'localhost' && !hostname.includes(':'))
          return 'notFull';
      } catch {
        return 'notLink';
      }
    }
    return null;
  }
  if (content.kind === 'wifi' && content.wifi.name) {
    const { password, security } = content.wifi;
    if (security === 'nopass') return null;
    if (!password) return 'needPassword';
    if (security === 'WPA' && password.length < 8) return 'shortPassword';
  }
  return null;
}

/** File name without its ending: "qr-example-com", "qr-wifi-cafe-blue", "qr-code". */
export function qrName(content: QrContent): string {
  let from = '';
  if (content.kind === 'link') {
    try {
      from = new URL(fullLink(content.link)).hostname.replace(/^www\./, '');
    } catch {
      from = '';
    }
  } else if (content.kind === 'wifi') from = `wifi ${content.wifi.name}`;
  const slug = from
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return slug ? `qr-${slug}` : 'qr-code';
}

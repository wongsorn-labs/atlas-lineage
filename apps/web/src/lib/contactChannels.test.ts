import { contactHref } from '@wongsorn-labs/atlas-lineage-shared';
import type { ContactChannelType } from '@wongsorn-labs/atlas-lineage-shared';

describe('contactHref', () => {
  it.each<[ContactChannelType, string, string | null]>([
    ['phone', '081-234 5678', 'tel:0812345678'],
    ['phone', '+66 81 234 5678', 'tel:+66812345678'],
    ['phone', 'ask Nid', null],
    ['email', 'nok@example.com', 'mailto:nok@example.com'],
    ['email', 'nok@example.com?bcc=x@y.z', null],
    ['line', 'nok.99', 'https://line.me/R/ti/p/~nok.99'],
    ['line', '@siamshop', 'https://line.me/R/ti/p/%40siamshop'],
    ['instagram', '@nok.k', 'https://www.instagram.com/nok.k'],
    ['tiktok', 'nok', 'https://www.tiktok.com/@nok'],
    ['facebook', 'Nok Siri', null],
    ['facebook', 'facebook.com/nok.siri', 'https://facebook.com/nok.siri'],
    ['facebook', 'https://www.facebook.com/profile.php?id=1', 'https://www.facebook.com/profile.php?id=1'],
    ['whatsapp', '+66 81 234 5678', 'https://wa.me/66812345678'],
    ['whatsapp', '081 234 5678', null],
    ['website', 'example.com', 'https://example.com/'],
    ['website', 'javascript:alert(1)', null],
    ['other', 'javascript:alert(1)', null],
    ['other', 'nok', null],
  ])('%s %s', (type, value, href) => {
    expect(contactHref({ type, value })).toBe(href);
  });
});

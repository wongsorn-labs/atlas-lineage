import { contactHref, hasRequiredLink } from '@wongsorn-labs/atlas-lineage-shared';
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
    ['instagram', '@nok.k', null],
    ['tiktok', 'https://www.tiktok.com/@nok', 'https://www.tiktok.com/@nok'],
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

describe('hasRequiredLink', () => {
  it('asks for a link for social accounts only, and takes an ID for LINE', () => {
    expect(hasRequiredLink({ type: 'facebook', value: 'Nok Siri' })).toBe(false);
    expect(hasRequiredLink({ type: 'instagram', value: 'nok.k' })).toBe(false);
    expect(hasRequiredLink({ type: 'instagram', value: 'instagram.com/nok.k' })).toBe(true);
    expect(hasRequiredLink({ type: 'line', value: 'nok.99' })).toBe(true);
    expect(hasRequiredLink({ type: 'phone', value: '081 234 5678' })).toBe(true);
  });
});

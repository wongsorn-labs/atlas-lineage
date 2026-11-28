import { describe, expect, it } from 'vitest';
import { getInitials } from './avatarStyle';

describe('getInitials', () => {
  it('uses the first consonant for Thai names that start with a leading vowel', () => {
    expect(getInitials('เอกชัย ใจดี')).toBe('อ');
    expect(getInitials('แม่')).toBe('ม');
    expect(getInitials('ไพโรจน์')).toBe('พ');
  });

  it('uses the first letter for Thai names that start with a consonant', () => {
    expect(getInitials('ต้น')).toBe('ต');
    expect(getInitials('สมชาย ใจดี')).toBe('ส');
  });

  it('keeps first and last initials for Latin names', () => {
    expect(getInitials('Ada Lovelace')).toBe('AL');
    expect(getInitials('Grace')).toBe('GR');
  });

  it('returns a placeholder for an empty name', () => {
    expect(getInitials('   ')).toBe('?');
  });
});

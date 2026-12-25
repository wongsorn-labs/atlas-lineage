import { THAI_PROVINCES, findThaiProvince } from '@wongsorn-labs/atlas-lineage-shared';

describe('thaiProvinces', () => {
  it('has all 77 provinces, each inside Thailand', () => {
    expect(new Set(THAI_PROVINCES.map((p) => p.th)).size).toBe(77);
    for (const p of THAI_PROVINCES) {
      expect(p.lat).toBeGreaterThan(5.6);
      expect(p.lat).toBeLessThan(20.5);
      expect(p.lng).toBeGreaterThan(97.3);
      expect(p.lng).toBeLessThan(105.7);
    }
  });

  it.each(['ลำปาง', 'จังหวัดลำปาง', 'จ.ลำปาง', ' Lampang ', 'lampang'])('finds Lampang from %j', (text) => {
    expect(findThaiProvince(text)?.en).toBe('Lampang');
  });

  it('knows everyday names and spacing variants', () => {
    expect(findThaiProvince('กรุงเทพฯ')?.en).toBe('Bangkok');
    expect(findThaiProvince('โคราช')?.en).toBe('Nakhon Ratchasima');
    expect(findThaiProvince('Chonburi')?.en).toBe('Chon Buri');
  });

  it.each(['', 'Paris', 'อำเภอเกาะคา ลำปาง', 'constructor'])('does not guess from %j', (text) => {
    expect(findThaiProvince(text)).toBeNull();
  });
});

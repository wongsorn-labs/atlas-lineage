import {
  THAI_PROVINCES, findThaiPlace, formatThaiPlace, loadThaiDistricts, pinForBirthPlace, thaiPlacePoint,
} from '@wongsorn-labs/atlas-lineage-shared';

describe('thaiPlaces', () => {
  it('finds every subdistrict again from its saved text, in both languages, inside Thailand', async () => {
    let count = 0;
    const wrong: string[] = [];
    for (const province of THAI_PROVINCES) {
      for (const district of await loadThaiDistricts(province)) {
        for (const subdistrict of district.subdistricts) {
          count++;
          const place = { province, district, subdistrict };
          const { lat, lng } = thaiPlacePoint(place);
          if (!(lat > 5.6 && lat < 20.5 && lng > 97.3 && lng < 105.7)) wrong.push(`${subdistrict.th} at ${lat}, ${lng}`);
          for (const language of ['th', 'en'] as const) {
            const text = formatThaiPlace(place, language);
            const found = await findThaiPlace(text);
            if (!found?.exact || found.subdistrict?.th !== subdistrict.th || found.district?.th !== district.th) wrong.push(text);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(count).toBe(7436);
  }, 30_000);

  it.each([
    ['ต.เวียง, อ.เมือง, จ.เชียงราย', 'Wiang, Mueang Chiang Rai, Chiang Rai', true],
    ['แขวงสีลม, เขตบางรัก, กรุงเทพฯ', 'Si Lom, Bang Rak, Bangkok', true],
    ['chiang khong,chiangrai', 'Chiang Khong, Chiang Rai', true],
    ['รพ.ศิริราช, บางกอกน้อย, กรุงเทพ', 'Bangkok Noi, Bangkok', false],
    ['บ้านเลขที่ 5, เชียงราย', 'Chiang Rai', false],
  ])('reads %j as %j', async (text, expected, exact) => {
    const found = await findThaiPlace(text);
    expect(found && formatThaiPlace(found, 'en')).toBe(expected);
    expect(found?.exact).toBe(exact);
  });

  it.each(['', 'Paris', 'Osaka, Japan', 'อำเภอเกาะคา ลำปาง'])('does not guess from %j', async (text) => {
    expect(await findThaiPlace(text)).toBeNull();
  });

  it('pins the district for a subdistrict that has no point of its own', async () => {
    const found = await findThaiPlace('พญาไท, พญาไท, กรุงเทพ');
    expect(found?.subdistrict).toMatchObject({ th: 'พญาไท', lat: null });
    expect(thaiPlacePoint(found!)).toMatchObject({ lat: found!.district!.lat });
  });

  it('never replaces entered coordinates with a rougher guess', async () => {
    const entered = { birthLat: 13.7586, birthLng: 100.4853 };
    const none = { birthLat: null, birthLng: null };
    const hospital = 'รพ.ศิริราช, บางกอกน้อย, กรุงเทพ';
    expect(await pinForBirthPlace(hospital, '', entered)).toBeNull();
    const rough = await pinForBirthPlace(hospital, '', none);
    expect(rough?.birthLat).toBeCloseTo(13.76, 1);
    expect(await pinForBirthPlace('Osaka', hospital, rough!)).toEqual(none);
    expect(await pinForBirthPlace('Osaka', hospital, entered)).toBeNull();
  });
});

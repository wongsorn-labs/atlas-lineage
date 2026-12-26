import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  THAI_PROVINCES, findThaiPlace, findThaiProvince, formatThaiPlace, loadThaiDistricts, movePin, thaiPlacePoint,
} from '@wongsorn-labs/atlas-lineage-shared';
import type { BirthPin, ThaiDistrict, ThaiPlace } from '@wongsorn-labs/atlas-lineage-shared';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const OTHER = 'other';

interface BirthPlaceFieldsProps {
  /** The birthplace as it is saved: "ม่วงยาย, เวียงแก่น, เชียงราย", or anything typed. */
  value: string;
  onChange: (value: string) => void;
  pin: BirthPin;
  onPinChange: (pin: BirthPin) => void;
  fieldClass: string;
  selectClass: string;
}

/** Province, then the districts in it, then the subdistricts in that one; or free text for anywhere else. */
export function BirthPlaceFields({ value, onChange, pin, onPinChange, fieldClass, selectClass }: BirthPlaceFieldsProps) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === 'th' ? 'th' : 'en';
  const provinceIn = (text: string) => findThaiProvince(text.split(',').pop() ?? '');

  const [place, setPlace] = useState<ThaiPlace | null>(() => {
    const province = provinceIn(value);
    return province && { province, district: null, subdistrict: null };
  });
  const [typing, setTyping] = useState(value.trim() !== '' && !place);
  const [districts, setDistricts] = useState<ThaiDistrict[] | null>(null);
  const [failed, setFailed] = useState(false);

  // Answers arrive after a download: only the newest question counts, against the pin as it is then.
  const latest = useRef(0);
  const pinNow = useRef(pin);
  pinNow.current = pin;

  const loadDistricts = async (province: ThaiPlace['province']) => {
    const question = ++latest.current;
    setDistricts(null);
    setFailed(false);
    try {
      const loaded = await loadThaiDistricts(province);
      if (question === latest.current) setDistricts(loaded);
    } catch {
      if (question === latest.current) setFailed(true);
    }
  };

  /** Shows saved text in the lists, or as text when the lists cannot hold all of it. */
  const readSaved = async () => {
    const province = provinceIn(value);
    if (!province) return;
    const question = ++latest.current;
    setFailed(false);
    try {
      const [found, loaded] = await Promise.all([findThaiPlace(value), loadThaiDistricts(province)]);
      if (question !== latest.current || !found) return;
      setPlace(found);
      setDistricts(loaded);
      setTyping(!found.exact);
      // People saved before districts were known have no pin yet, or only the province's.
      const moved = movePin(found, found, pinNow.current);
      if (moved) onPinChange(moved);
    } catch {
      if (question === latest.current) setFailed(true);
    }
  };

  useEffect(() => {
    void readSaved();
    return () => { latest.current++; };
    // Only the text the form opened with; later changes come from the handlers below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (next: ThaiPlace | null) => {
    const moved = movePin(next && { ...next, exact: true }, place, pin);
    if (moved) onPinChange(moved);
    setPlace(next);
    onChange(next ? formatThaiPlace(next, language) : '');
  };

  const chooseProvince = (code: string) => {
    setTyping(code === OTHER);
    latest.current++;
    // The text stays, so a hospital or a village can be added in front of it.
    if (code === OTHER) return;
    const province = THAI_PROVINCES.find((p) => p.code === code);
    choose(province ? { province, district: null, subdistrict: null } : null);
    if (province) void loadDistricts(province);
    else {
      setDistricts(null);
      setFailed(false);
    }
  };

  const type = async (text: string) => {
    onChange(text);
    const question = ++latest.current;
    const found = await findThaiPlace(text).catch(() => null);
    if (question !== latest.current) return;
    const moved = movePin(found, place, pinNow.current);
    if (moved) onPinChange(moved);
    setPlace(found);
  };

  const byName = <T extends { th: string; en: string }>(list: readonly T[]) =>
    [...list].sort((a, b) => a[language].localeCompare(b[language], language));

  const point = place && thaiPlacePoint(place);
  const pinned = point != null && point.lat === pin.birthLat && point.lng === pin.birthLng;
  const province = place?.province;
  const district = place?.district ?? null;

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium leading-none">{t('person.birthPlace')}</legend>
      <div className="grid grid-cols-2 gap-2">
        <select
          data-testid="birth-province-select"
          className={cn(selectClass, 'col-span-2')}
          aria-label={t('person.placeProvince')}
          value={typing ? OTHER : province?.code ?? ''}
          onChange={(e) => chooseProvince(e.target.value)}
        >
          <option value="">{t('person.placeProvince')}</option>
          <option value={OTHER}>{t('person.placeOther')}</option>
          {byName(THAI_PROVINCES).map((p) => <option key={p.code} value={p.code}>{p[language]}</option>)}
        </select>
        {typing ? (
          <Input
            data-testid="birth-place-input"
            className={cn(fieldClass, 'col-span-2')}
            aria-label={t('person.birthPlace')}
            autoComplete="off"
            placeholder={t('person.placeOtherPlaceholder')}
            value={value}
            onChange={(e) => void type(e.target.value)}
          />
        ) : (
          <>
            <select
              data-testid="birth-district-select"
              className={cn(selectClass, 'min-w-0 disabled:opacity-50')}
              aria-label={t('person.placeDistrict')}
              disabled={!districts}
              value={district?.th ?? ''}
              onChange={(e) => {
                if (!province) return;
                choose({ province, district: districts?.find((d) => d.th === e.target.value) ?? null, subdistrict: null });
              }}
            >
              <option value="">{t('person.placeDistrict')}</option>
              {byName(districts ?? []).map((d) => <option key={d.th} value={d.th}>{d[language]}</option>)}
            </select>
            <select
              data-testid="birth-subdistrict-select"
              className={cn(selectClass, 'min-w-0 disabled:opacity-50')}
              aria-label={t('person.placeSubdistrict')}
              disabled={!district}
              value={place?.subdistrict?.th ?? ''}
              onChange={(e) => {
                if (!province || !district) return;
                choose({ province, district, subdistrict: district.subdistricts.find((s) => s.th === e.target.value) ?? null });
              }}
            >
              <option value="">{t('person.placeSubdistrict')}</option>
              {byName(district?.subdistricts ?? []).map((s) => <option key={s.th} value={s.th}>{s[language]}</option>)}
            </select>
          </>
        )}
      </div>
      {failed && !typing && (
        <p role="alert" className="mt-1.5 text-xs text-destructive">
          {t('person.placeLoadFailed')}{' '}
          <button type="button" className="min-h-10 underline underline-offset-4" onClick={() => void readSaved()}>{t('person.placeRetry')}</button>
        </p>
      )}
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="place-status">
        {pinned && <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden="true" />}
        {pinned ? t('person.placePinned', { place: point[language] }) : t(typing ? 'person.placeOtherHint' : 'person.placeHint')}
      </p>
    </fieldset>
  );
}

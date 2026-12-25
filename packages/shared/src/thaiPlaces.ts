// Thai birthplaces down to the subdistrict: "ม่วงยาย, เวียงแก่น, เชียงราย". The names and
// points of one province load when they are needed (thaiPlaces/), never all 7,000 at once.

import { PLACE_LOADERS } from './thaiPlaces/loaders';
import { findThaiProvince, placeKey, type ThaiProvince } from './thaiProvinces';

export type SubdistrictRow = [th: string, en: string, lat?: number, lng?: number];
export type DistrictRow = [th: string, en: string, lat: number, lng: number, subdistricts: SubdistrictRow[]];

export interface ThaiSubdistrict {
  th: string;
  en: string;
  /** Null for the few drawn too recently to have a published boundary; the district's point stands in. */
  lat: number | null;
  lng: number | null;
}

/** An amphoe, or a khet in Bangkok. */
export interface ThaiDistrict {
  th: string;
  en: string;
  lat: number;
  lng: number;
  subdistricts: ThaiSubdistrict[];
}

export interface ThaiPlace {
  province: ThaiProvince;
  district: ThaiDistrict | null;
  subdistrict: ThaiSubdistrict | null;
}

export async function loadThaiDistricts(province: ThaiProvince): Promise<ThaiDistrict[]> {
  const { rows } = await PLACE_LOADERS[province.code]();
  return rows.map(([th, en, lat, lng, subdistricts]) => ({
    th, en, lat, lng,
    subdistricts: subdistricts.map(([sTh, sEn, sLat, sLng]) => ({ th: sTh, en: sEn, lat: sLat ?? null, lng: sLng ?? null })),
  }));
}

/** The place as it is saved, smallest part first. */
export function formatThaiPlace({ province, district, subdistrict }: ThaiPlace, language: 'th' | 'en'): string {
  return [subdistrict, district, province].flatMap((part) => (part ? [part[language]] : [])).join(', ');
}

const DISTRICT_PREFIX = /^(อำเภอ|อ\.|เขต)/;
const SUBDISTRICT_PREFIX = /^(ตำบล|ต\.|แขวง)/;

function findByName<T extends { th: string; en: string }>(list: T[], text: string, prefix: RegExp): T | null {
  const name = placeKey(text);
  const named = (wanted: string) => list.find((p) => placeKey(p.th) === wanted || placeKey(p.en) === wanted);
  return named(name) ?? named(name.replace(prefix, '')) ?? null;
}

/**
 * The Thai place that comma-separated text ends with, as finely as it can be recognised.
 * `exact` is false when something before it was not, such as a hospital or a village.
 */
export async function findThaiPlace(text: string): Promise<ThaiPlaceMatch | null> {
  const parts = text.split(',').map((part) => part.trim());
  const province = findThaiProvince(parts.pop() ?? '');
  if (!province) return null;
  const place: ThaiPlace = { province, district: null, subdistrict: null };
  if (parts.length === 0) return { ...place, exact: true };

  const districts = await loadThaiDistricts(province);
  const districtText = parts[parts.length - 1];
  // People write just "เมือง" for the capital district, whose full name is "เมืองเชียงราย".
  const isCapital = /^(อำเภอ|อ\.)?เมือง$/.test(placeKey(districtText));
  place.district = findByName(districts, isCapital ? `เมือง${province.th}` : districtText, DISTRICT_PREFIX);
  if (!place.district) return { ...place, exact: false };
  parts.pop();
  if (parts.length === 0) return { ...place, exact: true };

  place.subdistrict = findByName(place.district.subdistricts, parts[parts.length - 1], SUBDISTRICT_PREFIX);
  return { ...place, exact: place.subdistrict != null && parts.length === 1 };
}

/** The points a place can be pinned at, finest first. */
function pointsOf({ province, district, subdistrict }: ThaiPlace) {
  return [subdistrict, district, province].flatMap((part) =>
    part && part.lat != null && part.lng != null ? [{ th: part.th, en: part.en, lat: part.lat, lng: part.lng }] : []);
}

/** Where the place goes on the map, with the name of the part that point belongs to. */
export function thaiPlacePoint(place: ThaiPlace) {
  return pointsOf(place)[0];
}

export interface BirthPin {
  birthLat: number | null;
  birthLng: number | null;
}

/** Whether the pin is one this place gave, at any level, rather than coordinates someone entered. */
export function isPinOf(place: ThaiPlace, pin: BirthPin): boolean {
  return pointsOf(place).some((p) => p.lat === pin.birthLat && p.lng === pin.birthLng);
}

/** What `findThaiPlace` found in someone's birthplace text. */
export type ThaiPlaceMatch = ThaiPlace & { exact: boolean };

/**
 * How the map pin moves when a birthplace changes from `old` to `next`, or null to leave it.
 * A recognised place pins itself. A place recognised only in part, or not at all, never
 * replaces coordinates someone entered.
 */
export function movePin(next: ThaiPlaceMatch | null, old: ThaiPlace | null, pin: BirthPin): BirthPin | null {
  const cameFromName = old != null && isPinOf(old, pin);
  if (!next) return cameFromName ? { birthLat: null, birthLng: null } : null;
  const isEmpty = pin.birthLat == null && pin.birthLng == null;
  if (!next.exact && !cameFromName && !isEmpty) return null;
  const point = thaiPlacePoint(next);
  return { birthLat: point.lat, birthLng: point.lng };
}

/** `movePin` for two birthplace texts. */
export async function pinForBirthPlace(newPlace: string, oldPlace: string, oldPin: BirthPin): Promise<BirthPin | null> {
  return movePin(await findThaiPlace(newPlace), await findThaiPlace(oldPlace), oldPin);
}

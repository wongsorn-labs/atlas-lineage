import { buildHierarchy } from '@wongsorn-labs/atlas-lineage-shared';
import type {
  FamilyTreeMembership,
  FieldDefinition,
  KnowledgeGroup,
  KnowledgePeriod,
  LineSide,
  Person,
  Relationship,
  RelationshipType,
} from '@wongsorn-labs/atlas-lineage-shared';
import type { HierarchyEntry } from '@/api/client';

// The home page is public, so everyone in here is made up. Never copy a real
// person from a real tree into this file.

/**
 * One tree per language, so switching language changes every query key and the
 * views read the other language's data. No real tree has a negative id.
 */
const TREE_IDS = { en: -1, th: -2 } as const;

/** Text in both languages the app supports. */
type Bilingual = readonly [th: string, en: string];

interface SamplePerson {
  id: number;
  nickname: Bilingual;
  name: Bilingual;
  gender: 'male' | 'female';
  born: number;
  died?: number;
  place: Place;
  /** By field key, see FIELDS. */
  attributes?: Record<string, Bilingual>;
}

const PLACES = {
  bangkok: { name: ['กรุงเทพฯ', 'Bangkok'], lat: 13.7563, lng: 100.5018 },
  lampang: { name: ['ลำปาง', 'Lampang'], lat: 18.2888, lng: 99.4909 },
  khonKaen: { name: ['ขอนแก่น', 'Khon Kaen'], lat: 16.4322, lng: 102.8236 },
  ubon: { name: ['อุบลราชธานี', 'Ubon Ratchathani'], lat: 15.2448, lng: 104.8473 },
  chiangMai: { name: ['เชียงใหม่', 'Chiang Mai'], lat: 18.7883, lng: 98.9853 },
  chonburi: { name: ['ชลบุรี', 'Chonburi'], lat: 13.3611, lng: 100.9847 },
  udon: { name: ['อุดรธานี', 'Udon Thani'], lat: 17.4138, lng: 102.7872 },
} as const satisfies Record<string, { name: Bilingual; lat: number; lng: number }>;
type Place = keyof typeof PLACES;

/** The first person is the one the hierarchy view opens on. */
const PEOPLE: readonly SamplePerson[] = [
  { id: 1, nickname: ['ต้น', 'Ton'], name: ['ธนา ใจดี', 'Thana Jaidee'], gender: 'male', born: 1993, place: 'bangkok' },
  { id: 2, nickname: ['ป้อม', 'Pom'], name: ['วีระ ใจดี', 'Wira Jaidee'], gender: 'male', born: 1965, place: 'lampang' },
  {
    id: 3, nickname: ['นิด', 'Nid'], name: ['นิดา ใจดี', 'Nida Jaidee'], gender: 'female', born: 1968, place: 'khonKaen',
    attributes: { work: ['โรงพยาบาลชุมชน', 'Community hospital'], favourite: ['แกงเห็ด', 'Mushroom curry'] },
  },
  { id: 4, nickname: ['ชัย', 'Chai'], name: ['สมชัย ใจดี', 'Somchai Jaidee'], gender: 'male', born: 1938, died: 2015, place: 'lampang' },
  { id: 5, nickname: ['บัว', 'Bua'], name: ['บัวผัน ใจดี', 'Buaphan Jaidee'], gender: 'female', born: 1942, place: 'lampang' },
  { id: 6, nickname: ['บูรณ์', 'Boon'], name: ['สมบูรณ์ มีสุข', 'Somboon Meesuk'], gender: 'male', born: 1940, place: 'khonKaen' },
  { id: 7, nickname: ['แก้ว', 'Kaew'], name: ['แก้วตา มีสุข', 'Kaewta Meesuk'], gender: 'female', born: 1944, place: 'khonKaen' },
  {
    id: 8, nickname: ['ฝน', 'Fon'], name: ['ฝนทิพย์ ใจดี', 'Fonthip Jaidee'], gender: 'female', born: 1996, place: 'bangkok',
    attributes: { allergy: ['กุ้ง ปู', 'Shrimp, crab'] },
  },
  {
    id: 9, nickname: ['มิ้น', 'Mint'], name: ['มินตรา ทองดี', 'Mintra Thongdee'], gender: 'female', born: 1994, place: 'ubon',
    attributes: { work: ['โรงพยาบาลเด็ก', 'Children’s hospital'] },
  },
  {
    id: 10, nickname: ['บอล', 'Ball'], name: ['ธนกร รักเรียน', 'Thanakorn Rakrian'], gender: 'male', born: 1993, place: 'chonburi',
    attributes: { allergy: ['กุ้ง', 'Shrimp'], work: ['ร้านจักรยาน', 'Bicycle shop'] },
  },
  {
    id: 11, nickname: ['เจ', 'Jay'], name: ['จิราพร แสนสุข', 'Jiraporn Saensuk'], gender: 'female', born: 1992, place: 'chiangMai',
    attributes: { favourite: ['ข้าวซอย', 'Khao soi'] },
  },
  {
    id: 12, nickname: ['พี่หนึ่ง', 'Nueng'], name: ['วรรณา พูนผล', 'Wanna Poonphol'], gender: 'female', born: 1988, place: 'udon',
    attributes: { allergy: ['ถั่วลิสง กุ้ง', 'Peanuts, shrimp'] },
  },
];

const FIELDS: readonly { key: string; label: Bilingual }[] = [
  { key: 'work', label: ['ที่ทำงาน', 'Work'] },
  { key: 'favourite', label: ['ของโปรด', 'Favourite food'] },
  { key: 'allergy', label: ['แพ้อาหาร', 'Food allergy'] },
];

/** `[personId, relatedPersonId, type, side]`: the type is personId's role toward relatedPersonId. */
const RELATIONSHIPS: readonly (readonly [number, number, RelationshipType, LineSide?])[] = [
  [4, 5, 'spouse'],
  [6, 7, 'spouse'],
  [2, 3, 'spouse'],
  [1, 9, 'partner'],
  [4, 2, 'parent', 'paternal'],
  [5, 2, 'parent', 'maternal'],
  [6, 3, 'parent', 'paternal'],
  [7, 3, 'parent', 'maternal'],
  [2, 1, 'parent', 'paternal'],
  [3, 1, 'parent', 'maternal'],
  [2, 8, 'parent', 'paternal'],
  [3, 8, 'parent', 'maternal'],
];

const GROUPS: readonly { id: number; name: Bilingual }[] = [
  { id: 1, name: ['เพื่อนมัธยม', 'High school friends'] },
  { id: 2, name: ['เพื่อนมหาวิทยาลัย', 'University friends'] },
  { id: 3, name: ['ที่ทำงานแรก', 'First job'] },
  { id: 4, name: ['ชมรมวิ่ง', 'Running club'] },
];

/** `[personId, groupId, fromYear, toYear]`, with a null end for "still in touch". */
const PERIODS: readonly (readonly [number, number, number, number | null])[] = [
  [10, 1, 2005, 2011],
  [11, 1, 2008, 2011],
  [11, 2, 2011, 2015],
  [9, 2, 2013, 2015],
  [12, 3, 2015, 2019],
  [10, 4, 2018, null],
  [12, 4, 2020, null],
];

const STAMP = '2026-01-01T00:00:00.000Z';

export interface SampleTree {
  tree: FamilyTreeMembership;
  persons: Person[];
  /** Only the people with relatives, for the chart, which draws relationships. */
  family: Person[];
  relationships: Relationship[];
  fieldDefinitions: FieldDefinition[];
  groups: KnowledgeGroup[];
  periods: KnowledgePeriod[];
}

/** The sample tree in one language, in the shapes the API returns. */
export function buildSampleTree(language: string): SampleTree {
  const text = ([th, en]: Bilingual) => (language === 'th' ? th : en);
  const treeId = language === 'th' ? TREE_IDS.th : TREE_IDS.en;

  const persons = PEOPLE.map((p): Person => {
    const place = PLACES[p.place];
    const attributes: Record<string, Bilingual> = p.attributes ?? {};
    return {
      id: p.id,
      treeId,
      name: text(p.name),
      nickname: text(p.nickname),
      attributes: Object.fromEntries(Object.entries(attributes).map(([key, value]) => [key, text(value)])),
      jobTitle: null,
      contactChannels: [],
      photo: null,
      gender: p.gender,
      birthYear: p.born,
      birthMonth: null,
      birthDay: null,
      birthTime: null,
      deathYear: p.died ?? null,
      deathMonth: null,
      deathDay: null,
      deathTime: null,
      // People from one town would share a marker, so each sits a little apart.
      birthLat: place.lat + ((p.id % 4) - 1.5) * 0.12,
      birthLng: place.lng + ((p.id % 3) - 1) * 0.16,
      birthPlace: text(place.name),
      notes: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    };
  });

  const relationships = RELATIONSHIPS.map(([personId, relatedPersonId, type, side], index): Relationship => ({
    id: index + 1, treeId, personId, relatedPersonId, type, side: side ?? null, createdAt: STAMP,
  }));
  const related = new Set(relationships.flatMap((r) => [r.personId, r.relatedPersonId]));

  const groups = GROUPS.map((g, index): KnowledgeGroup => ({ id: g.id, name: text(g.name), sortOrder: index, parentId: null }));

  return {
    // A viewer, so the views leave out everything that would change data.
    tree: {
      id: treeId, name: text(['ตระกูลใจดี', 'Jaidee family']), description: null, ownerId: null, deletedAt: null, createdAt: STAMP, updatedAt: STAMP, role: 'viewer',
    },
    persons,
    family: persons.filter((p) => related.has(p.id)),
    relationships,
    fieldDefinitions: FIELDS.map((f, index): FieldDefinition => ({
      id: index + 1, treeId, key: f.key, label: text(f.label), category: 'general',
      valueType: 'text', visibility: 'members', createdBy: null, createdAt: STAMP,
    })),
    groups,
    periods: PERIODS.map(([personId, groupId, fromYear, toYear], index): KnowledgePeriod => ({
      id: index + 1, personId, groupId, groupName: groups.find((g) => g.id === groupId)!.name,
      parentGroupId: null, parentGroupName: null,
      fromYear, toYear, createdAt: STAMP,
    })),
  };
}

/** What `GET /api/relationships/hierarchy` would answer for one person of the sample. */
export function sampleHierarchy({ persons, relationships }: SampleTree, rootId: number): HierarchyEntry[] {
  return buildHierarchy(rootId, persons, relationships).map((node) => {
    const person = persons.find((p) => p.id === node.personId)!;
    return { ...node, name: person.name, nickname: person.nickname, photo: person.photo };
  });
}

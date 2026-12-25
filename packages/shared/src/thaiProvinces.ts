import { normalize } from './personSearch';

export interface ThaiProvince {
  th: string;
  en: string;
  /** The provincial capital, close enough to pin a birthplace on the map. */
  lat: number;
  lng: number;
}

export const THAI_PROVINCES: readonly ThaiProvince[] = [
  { th: 'กรุงเทพมหานคร', en: 'Bangkok', lat: 13.7563, lng: 100.5018 },
  { th: 'สมุทรปราการ', en: 'Samut Prakan', lat: 13.5991, lng: 100.5998 },
  { th: 'นนทบุรี', en: 'Nonthaburi', lat: 13.8591, lng: 100.5217 },
  { th: 'ปทุมธานี', en: 'Pathum Thani', lat: 14.0208, lng: 100.5250 },
  { th: 'พระนครศรีอยุธยา', en: 'Phra Nakhon Si Ayutthaya', lat: 14.3692, lng: 100.5877 },
  { th: 'อ่างทอง', en: 'Ang Thong', lat: 14.5896, lng: 100.4551 },
  { th: 'ลพบุรี', en: 'Lop Buri', lat: 14.7995, lng: 100.6534 },
  { th: 'สิงห์บุรี', en: 'Sing Buri', lat: 14.8936, lng: 100.3967 },
  { th: 'ชัยนาท', en: 'Chai Nat', lat: 15.1852, lng: 100.1251 },
  { th: 'สระบุรี', en: 'Saraburi', lat: 14.5289, lng: 100.9101 },
  { th: 'ชลบุรี', en: 'Chon Buri', lat: 13.3611, lng: 100.9847 },
  { th: 'ระยอง', en: 'Rayong', lat: 12.6814, lng: 101.2816 },
  { th: 'จันทบุรี', en: 'Chanthaburi', lat: 12.6112, lng: 102.1038 },
  { th: 'ตราด', en: 'Trat', lat: 12.2428, lng: 102.5175 },
  { th: 'ฉะเชิงเทรา', en: 'Chachoengsao', lat: 13.6904, lng: 101.0780 },
  { th: 'ปราจีนบุรี', en: 'Prachin Buri', lat: 14.0509, lng: 101.3728 },
  { th: 'นครนายก', en: 'Nakhon Nayok', lat: 14.2069, lng: 101.2131 },
  { th: 'สระแก้ว', en: 'Sa Kaeo', lat: 13.8240, lng: 102.0646 },
  { th: 'นครราชสีมา', en: 'Nakhon Ratchasima', lat: 14.9799, lng: 102.0978 },
  { th: 'บุรีรัมย์', en: 'Buri Ram', lat: 14.9930, lng: 103.1029 },
  { th: 'สุรินทร์', en: 'Surin', lat: 14.8829, lng: 103.4937 },
  { th: 'ศรีสะเกษ', en: 'Si Sa Ket', lat: 15.1186, lng: 104.3220 },
  { th: 'อุบลราชธานี', en: 'Ubon Ratchathani', lat: 15.2448, lng: 104.8473 },
  { th: 'ยโสธร', en: 'Yasothon', lat: 15.7926, lng: 104.1453 },
  { th: 'ชัยภูมิ', en: 'Chaiyaphum', lat: 15.8068, lng: 102.0317 },
  { th: 'อำนาจเจริญ', en: 'Amnat Charoen', lat: 15.8657, lng: 104.6258 },
  { th: 'บึงกาฬ', en: 'Bueng Kan', lat: 18.3609, lng: 103.6464 },
  { th: 'หนองบัวลำภู', en: 'Nong Bua Lam Phu', lat: 17.2218, lng: 102.4260 },
  { th: 'ขอนแก่น', en: 'Khon Kaen', lat: 16.4322, lng: 102.8236 },
  { th: 'อุดรธานี', en: 'Udon Thani', lat: 17.4138, lng: 102.7872 },
  { th: 'เลย', en: 'Loei', lat: 17.4860, lng: 101.7223 },
  { th: 'หนองคาย', en: 'Nong Khai', lat: 17.8783, lng: 102.7413 },
  { th: 'มหาสารคาม', en: 'Maha Sarakham', lat: 16.1851, lng: 103.3027 },
  { th: 'ร้อยเอ็ด', en: 'Roi Et', lat: 16.0538, lng: 103.6520 },
  { th: 'กาฬสินธุ์', en: 'Kalasin', lat: 16.4322, lng: 103.5061 },
  { th: 'สกลนคร', en: 'Sakon Nakhon', lat: 17.1664, lng: 104.1486 },
  { th: 'นครพนม', en: 'Nakhon Phanom', lat: 17.3920, lng: 104.7696 },
  { th: 'มุกดาหาร', en: 'Mukdahan', lat: 16.5436, lng: 104.7024 },
  { th: 'เชียงใหม่', en: 'Chiang Mai', lat: 18.7883, lng: 98.9853 },
  { th: 'ลำพูน', en: 'Lamphun', lat: 18.5745, lng: 99.0087 },
  { th: 'ลำปาง', en: 'Lampang', lat: 18.2888, lng: 99.4909 },
  { th: 'อุตรดิตถ์', en: 'Uttaradit', lat: 17.6201, lng: 100.0993 },
  { th: 'แพร่', en: 'Phrae', lat: 18.1446, lng: 100.1403 },
  { th: 'น่าน', en: 'Nan', lat: 18.7756, lng: 100.7730 },
  { th: 'พะเยา', en: 'Phayao', lat: 19.1665, lng: 99.9019 },
  { th: 'เชียงราย', en: 'Chiang Rai', lat: 19.9105, lng: 99.8406 },
  { th: 'แม่ฮ่องสอน', en: 'Mae Hong Son', lat: 19.3020, lng: 97.9654 },
  { th: 'นครสวรรค์', en: 'Nakhon Sawan', lat: 15.6987, lng: 100.1199 },
  { th: 'อุทัยธานี', en: 'Uthai Thani', lat: 15.3835, lng: 100.0246 },
  { th: 'กำแพงเพชร', en: 'Kamphaeng Phet', lat: 16.4828, lng: 99.5227 },
  { th: 'ตาก', en: 'Tak', lat: 16.8840, lng: 99.1259 },
  { th: 'สุโขทัย', en: 'Sukhothai', lat: 17.0056, lng: 99.8264 },
  { th: 'พิษณุโลก', en: 'Phitsanulok', lat: 16.8211, lng: 100.2659 },
  { th: 'พิจิตร', en: 'Phichit', lat: 16.4429, lng: 100.3487 },
  { th: 'เพชรบูรณ์', en: 'Phetchabun', lat: 16.4190, lng: 101.1606 },
  { th: 'ราชบุรี', en: 'Ratchaburi', lat: 13.5283, lng: 99.8134 },
  { th: 'กาญจนบุรี', en: 'Kanchanaburi', lat: 14.0228, lng: 99.5328 },
  { th: 'สุพรรณบุรี', en: 'Suphan Buri', lat: 14.4745, lng: 100.1177 },
  { th: 'นครปฐม', en: 'Nakhon Pathom', lat: 13.8199, lng: 100.0621 },
  { th: 'สมุทรสาคร', en: 'Samut Sakhon', lat: 13.5475, lng: 100.2744 },
  { th: 'สมุทรสงคราม', en: 'Samut Songkhram', lat: 13.4098, lng: 100.0023 },
  { th: 'เพชรบุรี', en: 'Phetchaburi', lat: 13.1119, lng: 99.9398 },
  { th: 'ประจวบคีรีขันธ์', en: 'Prachuap Khiri Khan', lat: 11.8126, lng: 99.7957 },
  { th: 'นครศรีธรรมราช', en: 'Nakhon Si Thammarat', lat: 8.4325, lng: 99.9599 },
  { th: 'กระบี่', en: 'Krabi', lat: 8.0863, lng: 98.9063 },
  { th: 'พังงา', en: 'Phangnga', lat: 8.4501, lng: 98.5255 },
  { th: 'ภูเก็ต', en: 'Phuket', lat: 7.8804, lng: 98.3923 },
  { th: 'สุราษฎร์ธานี', en: 'Surat Thani', lat: 9.1342, lng: 99.3334 },
  { th: 'ระนอง', en: 'Ranong', lat: 9.9529, lng: 98.6085 },
  { th: 'ชุมพร', en: 'Chumphon', lat: 10.4930, lng: 99.1800 },
  { th: 'สงขลา', en: 'Songkhla', lat: 7.1898, lng: 100.5954 },
  { th: 'สตูล', en: 'Satun', lat: 6.6238, lng: 100.0674 },
  { th: 'ตรัง', en: 'Trang', lat: 7.5563, lng: 99.6114 },
  { th: 'พัทลุง', en: 'Phatthalung', lat: 7.6167, lng: 100.0740 },
  { th: 'ปัตตานี', en: 'Pattani', lat: 6.8696, lng: 101.2501 },
  { th: 'ยะลา', en: 'Yala', lat: 6.5411, lng: 101.2804 },
  { th: 'นราธิวาส', en: 'Narathiwat', lat: 6.4255, lng: 101.8253 },
];

/** Everyday spellings that differ from the official name. */
const ALIASES: Record<string, string> = {
  กรุงเทพ: 'Bangkok',
  'กรุงเทพฯ': 'Bangkok',
  อยุธยา: 'Phra Nakhon Si Ayutthaya',
  ayutthaya: 'Phra Nakhon Si Ayutthaya',
  โคราช: 'Nakhon Ratchasima',
  korat: 'Nakhon Ratchasima',
};

const key = (text: string) => normalize(text).replace(/ /g, '');
const BY_NAME = new Map(THAI_PROVINCES.flatMap((p) => [[key(p.th), p], [key(p.en), p]] as const));

/** The province a birthplace names exactly, in Thai or English, with or without "จังหวัด". */
export function findThaiProvince(text: string): ThaiProvince | null {
  const name = key(text).replace(/^(จังหวัด|จ\.)/, '');
  const alias = Object.hasOwn(ALIASES, name) ? key(ALIASES[name]) : name;
  return BY_NAME.get(alias) ?? null;
}

export interface BirthPin {
  birthLat: number | null;
  birthLng: number | null;
}

/**
 * How a new birthplace moves the map pin, or null to leave it. Naming a province pins it.
 * Naming somewhere else drops a pin that came from the old name, but never coordinates
 * someone entered.
 */
export function pinForBirthPlace(newPlace: string, oldPlace: string, oldPin: BirthPin): BirthPin | null {
  const next = findThaiProvince(newPlace);
  if (next) return { birthLat: next.lat, birthLng: next.lng };
  const old = findThaiProvince(oldPlace);
  const cameFromName = old && oldPin.birthLat === old.lat && oldPin.birthLng === old.lng;
  return cameFromName ? { birthLat: null, birthLng: null } : null;
}

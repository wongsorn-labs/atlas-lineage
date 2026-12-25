import { normalize } from './personSearch';

export interface ThaiProvince {
  /** Department of Provincial Administration code, which names its file in thaiPlaces/. */
  code: string;
  th: string;
  en: string;
  /** The provincial capital, close enough to pin a birthplace on the map. */
  lat: number;
  lng: number;
}

export const THAI_PROVINCES: readonly ThaiProvince[] = [
  { code: '10', th: 'กรุงเทพมหานคร', en: 'Bangkok', lat: 13.7563, lng: 100.5018 },
  { code: '11', th: 'สมุทรปราการ', en: 'Samut Prakan', lat: 13.5991, lng: 100.5998 },
  { code: '12', th: 'นนทบุรี', en: 'Nonthaburi', lat: 13.8591, lng: 100.5217 },
  { code: '13', th: 'ปทุมธานี', en: 'Pathum Thani', lat: 14.0208, lng: 100.5250 },
  { code: '14', th: 'พระนครศรีอยุธยา', en: 'Phra Nakhon Si Ayutthaya', lat: 14.3692, lng: 100.5877 },
  { code: '15', th: 'อ่างทอง', en: 'Ang Thong', lat: 14.5896, lng: 100.4551 },
  { code: '16', th: 'ลพบุรี', en: 'Lop Buri', lat: 14.7995, lng: 100.6534 },
  { code: '17', th: 'สิงห์บุรี', en: 'Sing Buri', lat: 14.8936, lng: 100.3967 },
  { code: '18', th: 'ชัยนาท', en: 'Chai Nat', lat: 15.1852, lng: 100.1251 },
  { code: '19', th: 'สระบุรี', en: 'Saraburi', lat: 14.5289, lng: 100.9101 },
  { code: '20', th: 'ชลบุรี', en: 'Chon Buri', lat: 13.3611, lng: 100.9847 },
  { code: '21', th: 'ระยอง', en: 'Rayong', lat: 12.6814, lng: 101.2816 },
  { code: '22', th: 'จันทบุรี', en: 'Chanthaburi', lat: 12.6112, lng: 102.1038 },
  { code: '23', th: 'ตราด', en: 'Trat', lat: 12.2428, lng: 102.5175 },
  { code: '24', th: 'ฉะเชิงเทรา', en: 'Chachoengsao', lat: 13.6904, lng: 101.0780 },
  { code: '25', th: 'ปราจีนบุรี', en: 'Prachin Buri', lat: 14.0509, lng: 101.3728 },
  { code: '26', th: 'นครนายก', en: 'Nakhon Nayok', lat: 14.2069, lng: 101.2131 },
  { code: '27', th: 'สระแก้ว', en: 'Sa Kaeo', lat: 13.8240, lng: 102.0646 },
  { code: '30', th: 'นครราชสีมา', en: 'Nakhon Ratchasima', lat: 14.9799, lng: 102.0978 },
  { code: '31', th: 'บุรีรัมย์', en: 'Buri Ram', lat: 14.9930, lng: 103.1029 },
  { code: '32', th: 'สุรินทร์', en: 'Surin', lat: 14.8829, lng: 103.4937 },
  { code: '33', th: 'ศรีสะเกษ', en: 'Si Sa Ket', lat: 15.1186, lng: 104.3220 },
  { code: '34', th: 'อุบลราชธานี', en: 'Ubon Ratchathani', lat: 15.2448, lng: 104.8473 },
  { code: '35', th: 'ยโสธร', en: 'Yasothon', lat: 15.7926, lng: 104.1453 },
  { code: '36', th: 'ชัยภูมิ', en: 'Chaiyaphum', lat: 15.8068, lng: 102.0317 },
  { code: '37', th: 'อำนาจเจริญ', en: 'Amnat Charoen', lat: 15.8657, lng: 104.6258 },
  { code: '38', th: 'บึงกาฬ', en: 'Bueng Kan', lat: 18.3609, lng: 103.6464 },
  { code: '39', th: 'หนองบัวลำภู', en: 'Nong Bua Lam Phu', lat: 17.2218, lng: 102.4260 },
  { code: '40', th: 'ขอนแก่น', en: 'Khon Kaen', lat: 16.4322, lng: 102.8236 },
  { code: '41', th: 'อุดรธานี', en: 'Udon Thani', lat: 17.4138, lng: 102.7872 },
  { code: '42', th: 'เลย', en: 'Loei', lat: 17.4860, lng: 101.7223 },
  { code: '43', th: 'หนองคาย', en: 'Nong Khai', lat: 17.8783, lng: 102.7413 },
  { code: '44', th: 'มหาสารคาม', en: 'Maha Sarakham', lat: 16.1851, lng: 103.3027 },
  { code: '45', th: 'ร้อยเอ็ด', en: 'Roi Et', lat: 16.0538, lng: 103.6520 },
  { code: '46', th: 'กาฬสินธุ์', en: 'Kalasin', lat: 16.4322, lng: 103.5061 },
  { code: '47', th: 'สกลนคร', en: 'Sakon Nakhon', lat: 17.1664, lng: 104.1486 },
  { code: '48', th: 'นครพนม', en: 'Nakhon Phanom', lat: 17.3920, lng: 104.7696 },
  { code: '49', th: 'มุกดาหาร', en: 'Mukdahan', lat: 16.5436, lng: 104.7024 },
  { code: '50', th: 'เชียงใหม่', en: 'Chiang Mai', lat: 18.7883, lng: 98.9853 },
  { code: '51', th: 'ลำพูน', en: 'Lamphun', lat: 18.5745, lng: 99.0087 },
  { code: '52', th: 'ลำปาง', en: 'Lampang', lat: 18.2888, lng: 99.4909 },
  { code: '53', th: 'อุตรดิตถ์', en: 'Uttaradit', lat: 17.6201, lng: 100.0993 },
  { code: '54', th: 'แพร่', en: 'Phrae', lat: 18.1446, lng: 100.1403 },
  { code: '55', th: 'น่าน', en: 'Nan', lat: 18.7756, lng: 100.7730 },
  { code: '56', th: 'พะเยา', en: 'Phayao', lat: 19.1665, lng: 99.9019 },
  { code: '57', th: 'เชียงราย', en: 'Chiang Rai', lat: 19.9105, lng: 99.8406 },
  { code: '58', th: 'แม่ฮ่องสอน', en: 'Mae Hong Son', lat: 19.3020, lng: 97.9654 },
  { code: '60', th: 'นครสวรรค์', en: 'Nakhon Sawan', lat: 15.6987, lng: 100.1199 },
  { code: '61', th: 'อุทัยธานี', en: 'Uthai Thani', lat: 15.3835, lng: 100.0246 },
  { code: '62', th: 'กำแพงเพชร', en: 'Kamphaeng Phet', lat: 16.4828, lng: 99.5227 },
  { code: '63', th: 'ตาก', en: 'Tak', lat: 16.8840, lng: 99.1259 },
  { code: '64', th: 'สุโขทัย', en: 'Sukhothai', lat: 17.0056, lng: 99.8264 },
  { code: '65', th: 'พิษณุโลก', en: 'Phitsanulok', lat: 16.8211, lng: 100.2659 },
  { code: '66', th: 'พิจิตร', en: 'Phichit', lat: 16.4429, lng: 100.3487 },
  { code: '67', th: 'เพชรบูรณ์', en: 'Phetchabun', lat: 16.4190, lng: 101.1606 },
  { code: '70', th: 'ราชบุรี', en: 'Ratchaburi', lat: 13.5283, lng: 99.8134 },
  { code: '71', th: 'กาญจนบุรี', en: 'Kanchanaburi', lat: 14.0228, lng: 99.5328 },
  { code: '72', th: 'สุพรรณบุรี', en: 'Suphan Buri', lat: 14.4745, lng: 100.1177 },
  { code: '73', th: 'นครปฐม', en: 'Nakhon Pathom', lat: 13.8199, lng: 100.0621 },
  { code: '74', th: 'สมุทรสาคร', en: 'Samut Sakhon', lat: 13.5475, lng: 100.2744 },
  { code: '75', th: 'สมุทรสงคราม', en: 'Samut Songkhram', lat: 13.4098, lng: 100.0023 },
  { code: '76', th: 'เพชรบุรี', en: 'Phetchaburi', lat: 13.1119, lng: 99.9398 },
  { code: '77', th: 'ประจวบคีรีขันธ์', en: 'Prachuap Khiri Khan', lat: 11.8126, lng: 99.7957 },
  { code: '80', th: 'นครศรีธรรมราช', en: 'Nakhon Si Thammarat', lat: 8.4325, lng: 99.9599 },
  { code: '81', th: 'กระบี่', en: 'Krabi', lat: 8.0863, lng: 98.9063 },
  { code: '82', th: 'พังงา', en: 'Phangnga', lat: 8.4501, lng: 98.5255 },
  { code: '83', th: 'ภูเก็ต', en: 'Phuket', lat: 7.8804, lng: 98.3923 },
  { code: '84', th: 'สุราษฎร์ธานี', en: 'Surat Thani', lat: 9.1342, lng: 99.3334 },
  { code: '85', th: 'ระนอง', en: 'Ranong', lat: 9.9529, lng: 98.6085 },
  { code: '86', th: 'ชุมพร', en: 'Chumphon', lat: 10.4930, lng: 99.1800 },
  { code: '90', th: 'สงขลา', en: 'Songkhla', lat: 7.1898, lng: 100.5954 },
  { code: '91', th: 'สตูล', en: 'Satun', lat: 6.6238, lng: 100.0674 },
  { code: '92', th: 'ตรัง', en: 'Trang', lat: 7.5563, lng: 99.6114 },
  { code: '93', th: 'พัทลุง', en: 'Phatthalung', lat: 7.6167, lng: 100.0740 },
  { code: '94', th: 'ปัตตานี', en: 'Pattani', lat: 6.8696, lng: 101.2501 },
  { code: '95', th: 'ยะลา', en: 'Yala', lat: 6.5411, lng: 101.2804 },
  { code: '96', th: 'นราธิวาส', en: 'Narathiwat', lat: 6.4255, lng: 101.8253 },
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

/** Text to compare place names by: "Chonburi" and "Chon Buri" are the same. */
export const placeKey = (text: string) => normalize(text).replace(/ /g, '');
const BY_NAME = new Map(THAI_PROVINCES.flatMap((p) => [[placeKey(p.th), p], [placeKey(p.en), p]] as const));

/** The province a birthplace names exactly, in Thai or English, with or without "จังหวัด". */
export function findThaiProvince(text: string): ThaiProvince | null {
  const name = placeKey(text).replace(/^(จังหวัด|จ\.)/, '');
  const alias = Object.hasOwn(ALIASES, name) ? placeKey(ALIASES[name]) : name;
  return BY_NAME.get(alias) ?? null;
}

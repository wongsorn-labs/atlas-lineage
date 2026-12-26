// Rebuilds packages/shared/src/thaiPlaces/ (one file of districts and subdistricts per
// province), which is committed. Run it only to refresh the data:
//
//   node scripts/build-thai-places.mjs <thai-geo-db package dir> <thai-geolocate package dir>
//
// Names:  @nakorncode/thai-geo-db 3.0.0 on npm (MIT), keyed by Department of Provincial
//         Administration code.
// Points: thai-geolocate 1.0.3 on npm (MIT), which carries the "Thailand - Subnational
//         Administrative Boundaries" of OCHA / the Royal Thai Survey Department, keyed by the
//         same codes (CC BY-IGO: keep the credit in README.md). Only one point inside each
//         area is kept, not its outline.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [namesDir, areasDir] = process.argv.slice(2);
if (!namesDir || !areasDir) throw new Error('Usage: build-thai-places.mjs <thai-geo-db dir> <thai-geolocate dir>');
const out = resolve(import.meta.dirname, '../packages/shared/src/thaiPlaces');

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const names = (level) => json(join(namesDir, 'dist/relational', `${level}.json`));

/** Subdistricts the boundaries know under another code: renumbered since they were drawn. */
const RENUMBERED = { 530407: '530306' };

function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return sum / 2;
}

function centroid(ring) {
  const [ox, oy] = ring[0];
  const local = ring.map(([x, y]) => [x - ox, y - oy]);
  let x = 0;
  let y = 0;
  for (let i = 0; i < local.length - 1; i++) {
    const cross = local[i][0] * local[i + 1][1] - local[i + 1][0] * local[i][1];
    x += (local[i][0] + local[i + 1][0]) * cross;
    y += (local[i][1] + local[i + 1][1]) * cross;
  }
  const area = ringArea(local) * 6;
  return [ox + x / area, oy + y / area];
}

/** Where a horizontal line through `y` crosses the rings, west to east. */
function crossings(rings, y) {
  const xs = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length - 1; i++) {
      const [[x1, y1], [x2, y2]] = [ring[i], ring[i + 1]];
      if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
  }
  return xs.sort((a, b) => a - b);
}

/** The centre of the area's largest part, or, when that falls outside a curved one, the middle of its widest stretch there. */
function pointInside({ type, coordinates }) {
  const parts = type === 'Polygon' ? [coordinates] : coordinates;
  const rings = parts.reduce((a, b) => (Math.abs(ringArea(b[0])) > Math.abs(ringArea(a[0])) ? b : a));
  const [x, y] = centroid(rings[0]);
  const xs = crossings(rings, y);
  let widest = [x, x];
  for (let i = 0; i < xs.length; i += 2) {
    if (xs[i] <= x && x <= xs[i + 1]) return [x, y];
    if (xs[i + 1] - xs[i] > widest[1] - widest[0]) widest = [xs[i], xs[i + 1]];
  }
  return [(widest[0] + widest[1]) / 2, y];
}

function readPoints(folder, code) {
  const points = new Map();
  const dir = join(areasDir, 'assets/accuracy_level_2', folder);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    for (const { properties, geometry } of json(join(dir, file)).features) {
      const [lng, lat] = pointInside(geometry);
      points.set(properties[code].slice(2), [Number(lat.toFixed(4)), Number(lng.toFixed(4))]);
    }
  }
  return points;
}

const districtPoints = readPoints('amphoe', 'ADM2_PCODE');
const subdistrictPoints = readPoints('tambon', 'ADM3_PCODE');
const districts = names('districts');
const subdistricts = names('subdistricts');

/** Two places in one list with the same English name get the Thai one added, so a saved name finds the right one. */
function englishNames(list) {
  const key = (p) => p.nameEn.toLowerCase().replace(/\s/g, '');
  return list.map((p) => (list.filter((q) => key(q) === key(p)).length > 1 ? `${p.nameEn} (${p.name})` : p.nameEn));
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const provinces = names('provinces');
const withoutPoint = [];
for (const { id, nameEn } of provinces) {
  const inProvince = districts.filter((d) => d.provinceId === id);
  const districtsEn = englishNames(inProvince);
  const rows = inProvince.map((d, i) => {
    const inDistrict = subdistricts.filter((s) => s.districtId === d.id);
    const subdistrictsEn = englishNames(inDistrict);
    const subRows = inDistrict.map((s, j) => {
      const point = subdistrictPoints.get(s.id) ?? subdistrictPoints.get(RENUMBERED[s.id]);
      if (!point) withoutPoint.push(`${s.name}, ${d.name}`);
      return `    ${JSON.stringify([s.name, subdistrictsEn[j], ...(point ?? [])])},\n`;
    });
    const point = districtPoints.get(d.id);
    if (!point) throw new Error(`No boundary for district ${d.id} ${d.name}`);
    return `  [${JSON.stringify([d.name, districtsEn[i], ...point]).slice(1, -1)}, [\n${subRows.join('')}  ]],\n`;
  });
  writeFileSync(
    join(out, `th-places-${id}.ts`),
    `// ${nameEn}. Generated by scripts/build-thai-places.mjs; do not edit.\nimport type { DistrictRow } from '../thaiPlaces';\n\nexport const rows: DistrictRow[] = [\n${rows.join('')}];\n`,
  );
}
writeFileSync(
  join(out, 'loaders.ts'),
  `// Generated by scripts/build-thai-places.mjs; do not edit.\nimport type { DistrictRow } from '../thaiPlaces';\n\n/** One dynamic import per province, so the web app downloads only the province someone picks. */\nexport const PLACE_LOADERS: Record<string, () => Promise<{ rows: DistrictRow[] }>> = {\n${provinces.map(({ id }) => `  ${id}: () => import('./th-places-${id}'),\n`).join('')}};\n`,
);
console.log(`${provinces.length} provinces, ${districts.length} districts, ${subdistricts.length} subdistricts`);
console.log(`No boundary yet, so the pin falls back to the district (${withoutPoint.length}): ${withoutPoint.join('; ')}`);

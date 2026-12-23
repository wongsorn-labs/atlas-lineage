import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { MapView } from './MapView';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';

const auth = vi.hoisted(() => {
  // Leaflet checks for createSVGRect at import to decide whether it can draw
  // lines; jsdom doesn't implement it, so Polyline would have no renderer.
  Object.defineProperty(SVGSVGElement.prototype, 'createSVGRect', {
    configurable: true,
    value: () => ({}),
  });
  return { defaultCountry: 'THA' as string | null };
});

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'a@example.com', defaultCountry: auth.defaultCountry } }),
}));
vi.mock('../contexts/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));

const makePerson = (id: number, birthLat: number, birthLng: number) =>
  ({ id, name: `Person ${id}`, nickname: `P${id}`, birthLat, birthLng }) as Person;

const persons = [makePerson(1, 13.75, 100.5), makePerson(2, 18.79, 98.98)];
const relationships = [
  { id: 1, personId: 1, relatedPersonId: 2, type: 'parent', side: null, createdAt: '' },
] as Relationship[];

const map = () => (
  <StrictMode>
    <MapView
      persons={persons}
      relationships={relationships}
      selectedPerson={null}
      onSelectPerson={() => {}}
    />
  </StrictMode>
);

// Uses the real react-leaflet: version 4 threw "Map container is already
// initialized" when StrictMode mounted the map twice.
describe('MapView under StrictMode', () => {
  beforeEach(() => {
    auth.defaultCountry = 'THA';
  });

  it('mounts one map with its markers and line', () => {
    const { container } = render(map());

    expect(container.querySelectorAll('.leaflet-container')).toHaveLength(1);
    expect(container.querySelectorAll('.atlas-marker')).toHaveLength(2);
    expect(container.querySelectorAll('path.leaflet-interactive')).toHaveLength(1);
  });

  it('remounts when the default country changes', () => {
    const { container, rerender } = render(map());

    auth.defaultCountry = 'JPN';
    rerender(map());

    expect(container.querySelectorAll('.leaflet-container')).toHaveLength(1);
    expect(container.querySelectorAll('.atlas-marker')).toHaveLength(2);
  });

  it('can be closed and opened again', () => {
    const first = render(map());
    first.unmount();

    const { container } = render(map());
    expect(container.querySelectorAll('.atlas-marker')).toHaveLength(2);
  });
});

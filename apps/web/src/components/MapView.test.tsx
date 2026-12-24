import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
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

// jsdom lays nothing out; fitting needs a map with a size.
const giveMapSize = () => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700);
};
afterEach(() => vi.restoreAllMocks());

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

describe('MapView pins', () => {
  const show = (people: Person[], onSelectPerson = vi.fn()) => {
    const view = render(<MapView persons={people} relationships={relationships} selectedPerson={null} onSelectPerson={onSelectPerson} />);
    return { ...view, onSelectPerson };
  };

  it('labels a pin with the nickname and birthplace, as text', () => {
    auth.defaultCountry = 'THA';
    const { container, onSelectPerson } = show([{ ...persons[0], nickname: '<b>Ton</b>', birthPlace: 'Bangkok' }]);
    const pin = container.querySelector('.atlas-pin')!;
    expect(pin).toHaveTextContent('<b>Ton</b>Bangkok');
    fireEvent.click(container.querySelector('.atlas-marker')!);
    expect(onSelectPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }));
  });

  it('puts people born in the same place on one pin, and lets the reader choose one', async () => {
    auth.defaultCountry = 'THA';
    const { container, onSelectPerson } = show([persons[0], { ...persons[0], id: 3, nickname: 'P3' }]);
    expect(container.querySelectorAll('.atlas-marker')).toHaveLength(1);
    fireEvent.click(container.querySelector('.atlas-marker')!);
    expect(onSelectPerson).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'P3' }));
    expect(onSelectPerson).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });

  it('opens on everyone when no country is set, and on the country when one is', () => {
    giveMapSize();
    auth.defaultCountry = null;
    const first = show(persons);
    expect(first.container.querySelectorAll('.atlas-marker')).toHaveLength(2);
    first.unmount();

    // Zoomed out to a large country, these two are a few pixels apart and share a pin.
    auth.defaultCountry = 'CAN';
    const { container } = show(persons);
    expect(container.querySelectorAll('.atlas-marker')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show everyone' }));
    expect(container.querySelectorAll('.atlas-marker')).toHaveLength(2);
  });
});

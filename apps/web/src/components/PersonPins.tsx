import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Maximize } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';
import { groupPins } from '@/lib/mapPins';
import { PersonPin } from './PersonPin';
import { RelationshipLines } from './RelationshipLines';

interface PersonPinsProps {
  /** Only people with coordinates. */
  persons: Person[];
  relationships: Relationship[];
  selectedPerson: Person | null;
  onSelectPerson: (p: Person | null) => void;
  /** Frame everyone when the map opens, instead of leaving it where it is. */
  fitOnOpen: boolean;
}

/** Everyone's pins, the lines between them, and the button that brings them all into view. */
export function PersonPins({ persons, relationships, selectedPerson, onSelectPerson, fitOnOpen }: PersonPinsProps) {
  const { t } = useTranslation();
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  const fit = useCallback(() => {
    // A map that is not laid out yet has no size to fit into.
    const { x: width } = map.getSize();
    if (persons.length === 0 || width === 0) return;
    // Room for half a pin at the sides (less on phones, or they would open far out),
    // and for a pin and the view switcher at the top.
    const side = Math.min(96, width * 0.2);
    map.fitBounds(L.latLngBounds(persons.map((p) => [p.birthLat!, p.birthLng!])), {
      paddingTopLeft: [side, 116],
      paddingBottomRight: [side, 32],
      maxZoom: 10,
      animate: false,
    });
  }, [map, persons]);

  useEffect(() => {
    if (fitOnOpen) fit();
    // Only on opening: adding or editing someone must not move the map under the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pins = useMemo(
    () =>
      groupPins(persons, (p) => map.project([p.birthLat!, p.birthLng!], zoom)).map((pin) => ({
        persons: pin.persons,
        position: map.unproject([pin.x, pin.y], zoom),
      })),
    [map, persons, zoom],
  );

  // Lines end at the pins, and people who share a pin need none.
  const pinOf = new Map(pins.flatMap((pin) => pin.persons.map((p) => [p.id, pin] as const)));
  const ends = pins.flatMap(({ persons: group, position }) =>
    group.map((p) => ({ ...p, birthLat: position.lat, birthLng: position.lng })),
  );

  return (
    <>
      <RelationshipLines
        persons={ends}
        relationships={relationships.filter((r) => pinOf.get(r.personId) !== pinOf.get(r.relatedPersonId))}
      />
      {pins.map((pin) => (
        <PersonPin
          key={pin.persons.map((p) => p.id).join('-')}
          persons={pin.persons}
          position={pin.position}
          selectedPerson={selectedPerson}
          onSelect={onSelectPerson}
        />
      ))}
      {persons.length > 0 && (
        <div className="leaflet-top leaflet-left mt-20">
          <div className="leaflet-control leaflet-bar">
            <button
              type="button"
              className="flex size-[30px] items-center justify-center bg-card text-foreground"
              onClick={fit}
              aria-label={t('map.showEveryone')}
              title={t('map.showEveryone')}
            >
              <Maximize className="size-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

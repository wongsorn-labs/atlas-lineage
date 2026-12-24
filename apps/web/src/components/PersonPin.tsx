import { useMemo } from 'react';
import { Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useTranslation } from 'react-i18next';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { getAvatarColors, getInitials } from '@/lib/avatarStyle';
import { PIN_FACES, pinLabel, shownName } from '@/lib/mapPins';
import { Avatar } from './ui/avatar';

function element(tag: string, className: string, text?: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Leaflet draws a marker from a DOM node. Names go in as text, never as HTML, because people type them. */
function pinIcon(persons: Person[], isSelected: boolean): L.DivIcon {
  const pin = element('div', isSelected ? 'atlas-pin atlas-pin-selected' : 'atlas-pin');
  const faces = pin.appendChild(element('span', 'atlas-pin-faces'));
  for (const person of persons.slice(0, PIN_FACES)) {
    if (person.photo) {
      const img = faces.appendChild(element('img', 'atlas-pin-face')) as HTMLImageElement;
      img.src = person.photo;
      img.alt = '';
    } else {
      const { bg, fg } = getAvatarColors(shownName(person));
      const face = faces.appendChild(element('span', 'atlas-pin-face', getInitials(shownName(person))));
      face.ariaHidden = 'true';
      face.style.backgroundImage = `linear-gradient(${bg}, ${bg})`;
      face.style.color = fg;
    }
  }
  const { names, more, place } = pinLabel(persons);
  const text = pin.appendChild(element('span', 'atlas-pin-text'));
  const title = text.appendChild(element('span', 'atlas-pin-title'));
  title.appendChild(element('span', 'atlas-pin-names', names));
  if (more) title.appendChild(element('span', 'atlas-pin-more', `+${more}`));
  if (place) text.appendChild(element('span', 'atlas-pin-place', place));
  return L.divIcon({ className: 'atlas-marker', html: pin, iconSize: [0, 0], popupAnchor: [0, -48] });
}

interface PersonPinProps {
  persons: Person[];
  position: L.LatLng;
  selectedPerson: Person | null;
  onSelect: (p: Person) => void;
}

/** A labelled pin. One person opens their card; several open a list to choose from. */
export function PersonPin({ persons, position, selectedPerson, onSelect }: PersonPinProps) {
  const { t } = useTranslation();
  const map = useMap();
  const isSelected = persons.some((p) => p.id === selectedPerson?.id);
  const icon = useMemo(() => pinIcon(persons, isSelected), [persons, isSelected]);
  const single = persons.length === 1 ? persons[0] : null;

  return (
    <Marker
      position={position}
      icon={icon}
      zIndexOffset={isSelected ? 1000 : 0}
      eventHandlers={{
        click: () => single && onSelect(single),
        keypress: (e) => single && e.originalEvent.key === 'Enter' && onSelect(single),
      }}
    >
      {!single && (
        <Popup minWidth={200} maxHeight={280}>
          <ul className="atlas-pin-list" aria-label={t('map.peopleHere', { count: persons.length })}>
            {persons.map((person) => (
              <li key={person.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center gap-3 text-left"
                  onClick={() => {
                    map.closePopup();
                    onSelect(person);
                  }}
                >
                  <Avatar name={shownName(person)} photo={person.photo} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{shownName(person)}</span>
                    {person.birthPlace && <span className="block truncate text-xs text-muted-foreground">{person.birthPlace}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Popup>
      )}
    </Marker>
  );
}

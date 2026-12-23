import { MapContainer, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PersonMarker } from './PersonMarker';
import { RelationshipLines } from './RelationshipLines';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { getCountryMapDefault } from '../lib/countries';
import type { Person, Relationship } from '@wongsorn-labs/atlas-lineage-shared';

// Fix Leaflet default marker icon paths broken by Vite bundling
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
});

interface MapViewProps {
  persons: Person[];
  relationships: Relationship[];
  selectedPerson: Person | null;
  onSelectPerson: (p: Person | null) => void;
  /**
   * Set when the map sits inside a scrolling page: it opens on this country
   * and leaves the mouse wheel and one-finger drags to the page.
   */
  embedCountry?: string;
}

export function MapView({ persons, relationships, selectedPerson, onSelectPerson, embedCountry }: MapViewProps) {
  const mappable = persons.filter((p) => p.birthLat != null && p.birthLng != null);
  const { theme } = useTheme();
  const { user } = useAuth();
  const mapDefault = getCountryMapDefault(embedCountry ?? user?.defaultCountry);

  return (
    <MapContainer
      key={mapDefault.code}
      center={mapDefault.center}
      zoom={mapDefault.zoom}
      scrollWheelZoom={!embedCountry}
      dragging={!(embedCountry && L.Browser.mobile)}
      className={`isolate h-full w-full${theme === 'dark' ? ' map-dark' : ''}`}
      style={{ height: '100%', width: '100%' }}
    >
      {/* CARTO's basemap CDN now serves "API KEY REQUIRED" tiles without a key, so
          use keyless OSM tiles; dark mode is a CSS filter (`.map-dark` in app.css). */}
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <RelationshipLines persons={mappable} relationships={relationships} />
      {mappable.map((person) => (
        <PersonMarker
          key={person.id}
          person={person}
          isSelected={selectedPerson?.id === person.id}
          onSelect={onSelectPerson}
        />
      ))}
    </MapContainer>
  );
}

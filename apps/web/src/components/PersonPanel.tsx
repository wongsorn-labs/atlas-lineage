import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Person } from '@wongsorn-labs/atlas-lineage-shared';
import { PersonCard } from './PersonCard';

interface PersonPanelProps {
  person: Person;
  onSelect: (person: Person | null) => void;
  /** For the home page's sample: sized to its frame instead of the screen, and without any action that changes data. */
  sample?: boolean;
}

/** The chosen person's card over the current view: a side panel, or a bottom sheet on phones. */
export function PersonPanel({ person, onSelect, sample = false }: PersonPanelProps) {
  const { t } = useTranslation();
  return (
    <aside
      data-testid="person-panel"
      aria-label={person.nickname ?? person.name}
      className={`absolute inset-x-3 bottom-3 z-(--z-dropdown) overflow-y-auto md:inset-x-auto md:right-3 md:top-3 md:bottom-auto md:w-80 ${
        sample ? 'max-h-[60%] md:max-h-[calc(100%-1.5rem)]' : 'max-h-[60dvh] md:max-h-[calc(100dvh-4rem)]'
      }`}
    >
      <div className="mb-2 flex justify-end">
        <button
          type="button"
          className="glass-card flex size-10 items-center justify-center text-(--text-primary)"
          onClick={() => onSelect(null)}
          aria-label={t('sidebar.closeMenu')}
        >
          <X className="size-4" />
        </button>
      </div>
      <PersonCard person={person} onSelect={onSelect} readOnly={sample} />
    </aside>
  );
}

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MoveToFamilyInput, Person } from '@wongsorn-labs/atlas-lineage-shared';
import { ApiError } from '../api/client';
import { useTree } from '../contexts/TreeContext';
import { useMovePerson } from '../hooks/usePersons';
import { displayName } from '@/lib/personSearch';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface MovePersonDialogProps {
  person: Person;
  /** Out of a Family into the user's contacts, or a contact into a Family. */
  to: 'contacts' | 'family';
  onClose: () => void;
}

const NEW = 'new';

/** The last word of a full name, or null when there is only a first name or a nickname. */
export function surnameOf(person: Pick<Person, 'name'>): string | null {
  const words = person.name.trim().split(/\s+/);
  return words.length > 1 ? words[words.length - 1] : null;
}

/** Asks before moving someone between a Family and the user's contacts, and where to. Mount it to open it. */
export function MovePersonDialog({ person, to, onClose }: MovePersonDialogProps) {
  const { t } = useTranslation();
  const { trees } = useTree();
  const move = useMovePerson(person.treeId);
  const name = displayName(person);
  const surname = surnameOf(person);
  const editable = trees.filter((tree) => tree.role !== 'viewer');
  // Someone whose surname already names a Family most likely belongs there.
  const sameSurname = surname ? editable.find((tree) => tree.name.toLowerCase().includes(surname.toLowerCase())) : undefined;
  const [target, setTarget] = useState(sameSurname ? String(sameSurname.id) : NEW);
  const [newName, setNewName] = useState(surname ? t('contacts.familyOf', { surname }) : '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    let destination: MoveToFamilyInput | 'contacts' = 'contacts';
    if (to === 'family') {
      if (target === NEW && !newName.trim()) {
        setError(t('contacts.familyNameRequired'));
        return;
      }
      destination = target === NEW ? { newFamilyName: newName.trim() } : { familyId: Number(target) };
    }
    try {
      await move.mutateAsync({ id: person.id, to: destination });
      onClose();
    } catch (e) {
      setError(t(e instanceof ApiError && e.status === 409 ? 'contacts.partOfLineage' : 'person.saveFailed'));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display">
            {t(to === 'contacts' ? 'contacts.moveOutTitle' : 'contacts.moveInTitle', { name })}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <p className="text-sm text-(--text-secondary)">
            {t(to === 'contacts' ? 'contacts.moveOutBody' : 'contacts.moveInBody', { name })}
          </p>
          {to === 'family' && (
            <>
              <div>
                <Label htmlFor="move-target">{t('contacts.targetLabel')}</Label>
                <select
                  id="move-target"
                  data-testid="move-target"
                  className="h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value={NEW}>{t('contacts.newFamily')}</option>
                  {editable.map((tree) => <option key={tree.id} value={tree.id}>{tree.name}</option>)}
                </select>
              </div>
              {target === NEW && (
                <div>
                  <Label htmlFor="move-new-name">{t('contacts.familyName')}</Label>
                  <Input
                    id="move-new-name"
                    data-testid="move-new-name"
                    className="h-11 md:h-9"
                    maxLength={100}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t('contacts.familyNamePlaceholder')}
                  />
                </div>
              )}
            </>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11 px-4 md:h-9" onClick={onClose}>
              {t('person.cancel')}
            </Button>
            <Button type="submit" className="h-11 flex-1 md:h-9" disabled={move.isPending} data-testid="move-submit">
              {move.isPending ? t('saving') : t('contacts.moveButton')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

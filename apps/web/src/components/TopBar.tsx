import { useMemo, useRef, useState } from 'react';
import { LogOut, Search, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { APP_VERSION, groupTree, type Person, type TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import { Avatar } from './ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { PersonForm, type KnownThrough, type PersonFormValues } from './PersonForm';
import { MenuSection, TreeMenu } from './TreeMenu';
import { BirthdaysDialog } from './BirthdaysDialog';
import { SettingsDialog } from './SettingsDialog';
import { useAuth } from '../contexts/AuthContext';
import { useTree } from '../contexts/TreeContext';
import { useCreatePerson, useUpdatePerson } from '@/hooks/usePersons';
import { useCreatePeriod } from '@/hooks/usePeriods';
import { useGroups } from '@/hooks/useGroups';
import { useFieldDefinitions } from '@/hooks/useFieldDefinitions';
import { useSearchContext } from '@/hooks/usePeopleSearch';
import { describeMatch, displayName, searchPeople } from '@/lib/personSearch';

interface TopBarProps {
  persons: Person[];
  /** People the user knows who are in no Family. Searched too, and marked. */
  contacts?: Person[];
  /** The people of all the user's Families and their contacts, whose birthdays are listed. */
  everyone?: TimelinePerson[];
  onSelectPerson: (person: Person | null) => void;
}

const NO_CONTACTS: Person[] = [];
const NO_ONE: TimelinePerson[] = [];

/**
 * Single top bar for every screen size: group name, person search, and a
 * user menu. Group management, settings and sign-out live in the menu, so the
 * views get the full screen. Adding a person is a floating button, or a
 * button in the bar on phones, where it would cover the list.
 */
export function TopBar({ persons, contacts = NO_CONTACTS, everyone = NO_ONE, onSelectPerson }: TopBarProps) {
  const { t } = useTranslation();
  const { signOut, user } = useAuth();
  const { trees, currentTree, currentTreeId, setCurrentTreeId } = useTree();
  const contactsTreeId = user?.contactsTreeId ?? null;
  const [search, setSearch] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // Someone who can only view the open Family adds people to their own contacts.
  const viewOnly = currentTree?.role === 'viewer';
  const [asContact, setAsContact] = useState(false);
  const addToTreeId = contactsTreeId != null && (asContact || viewOnly) ? contactsTreeId : currentTreeId;
  const { data: fieldDefinitions = [] } = useFieldDefinitions(addToTreeId);
  const createPerson = useCreatePerson(addToTreeId);
  const updatePerson = useUpdatePerson(addToTreeId);
  const createPeriod = useCreatePeriod();
  const { data: groups = [] } = useGroups();
  // Set once the person is saved but their group is not, so a retry does not add them twice.
  const savedPersonId = useRef<number | null>(null);
  const searchContext = useSearchContext(currentTreeId, contactsTreeId);

  const matches = useMemo(() => {
    if (!search.trim()) return [];
    return searchPeople([...persons, ...contacts], search, searchContext).slice(0, 8);
  }, [persons, contacts, search, searchContext]);
  const contactIds = useMemo(() => new Set(contacts.map((p) => p.id)), [contacts]);

  const pick = (person: Person) => {
    onSelectPerson(person);
    setSearch('');
    setMobileSearchOpen(false);
  };

  const setAddDialog = (open: boolean) => {
    savedPersonId.current = null;
    setAsContact(false);
    setAddOpen(open);
  };

  const addPerson = async (values: PersonFormValues, known: KnownThrough | null) => {
    if (savedPersonId.current == null) savedPersonId.current = (await createPerson.mutateAsync(values)).id;
    else await updatePerson.mutateAsync({ id: savedPersonId.current, data: values });
    if (known) await createPeriod.mutateAsync({ personId: savedPersonId.current, ...known, toYear: null });
    setAddDialog(false);
  };

  const searchField = (
    <div className="relative w-full">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-(--text-muted)" aria-hidden="true" />
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t('sidebar.searchPlaceholder')}
        aria-label={t('sidebar.searchAria')}
        data-testid="person-search"
        className="input-glass h-10 w-full pl-8 text-base md:h-8 md:text-xs"
      />
      {search.trim() && (
        <ul
          data-testid="person-search-results"
          className="absolute inset-x-0 top-full z-(--z-dropdown) mt-1 max-h-72 overflow-y-auto rounded-xl border border-(--border) bg-(--bg-card) p-1 shadow-md"
        >
          {matches.length === 0 && <li className="px-3 py-2 text-xs text-(--text-muted)">{t('sidebar.noResults')}</li>}
          {matches.map(({ person, reason }) => {
            const why = [contactIds.has(person.id) ? t('contacts.label') : null, describeMatch(reason, t)].filter(Boolean).join(' · ');
            return (
              <li key={person.id}>
                {/* The nickname is the button's name and the match reason its description,
                    so the result is announced (and found by tests) by nickname. */}
                <button
                  type="button"
                  aria-labelledby={`search-result-${person.id}`}
                  aria-describedby={why ? `search-why-${person.id}` : undefined}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                  onClick={() => pick(person)}
                >
                  <Avatar name={displayName(person)} photo={person.photo} className="h-7 w-7 text-[10px]" />
                  <span className="min-w-0">
                    <span id={`search-result-${person.id}`} className="block truncate">
                      {displayName(person)}
                    </span>
                    {why && (
                      <span id={`search-why-${person.id}`} className="block truncate text-xs text-(--text-muted)">
                        {why}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  return (
    <>
      <header
        data-testid="top-bar"
        className="absolute inset-x-0 top-0 z-(--z-topbar) flex h-14 items-center gap-2 border-b border-(--border) bg-(--bg-card) px-3"
      >
        <img src="/icon-192.png" alt="" className="hidden h-8 w-8 flex-shrink-0 rounded-lg sm:block" />
        <Select
          value={currentTreeId != null ? String(currentTreeId) : undefined}
          onValueChange={(value) => setCurrentTreeId(Number(value))}
        >
          <SelectTrigger data-testid="tree-select" aria-label={t('tree.selectLabel')} className="h-9 w-36 min-w-0 shrink text-xs md:w-52">
            <SelectValue placeholder={t('tree.selectLabel')}>
              {(value: string | null) => trees.find((tree) => String(tree.id) === value)?.name ?? t('tree.selectLabel')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {trees.map((tree) => (
              <SelectItem key={tree.id} value={String(tree.id)}>
                {tree.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden w-72 md:block">{searchField}</div>
          <button
            type="button"
            className="btn-ghost flex size-10 items-center justify-center md:hidden"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label={t('sidebar.searchAria')}
            aria-expanded={mobileSearchOpen}
          >
            <Search className="size-4" />
          </button>
          <BirthdaysDialog people={everyone} onSelectPerson={onSelectPerson} />
          <button
            type="button"
            onClick={() => setAddDialog(true)}
            aria-label={t('sidebar.addPersonAria')}
            data-testid="add-person-button-mobile"
            className="flex h-10 items-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:hidden"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            {t('sidebar.add')}
          </button>
          <button
            type="button"
            className="flex size-10 items-center justify-center rounded-full"
            onClick={() => setMenuOpen(true)}
            aria-label={t('sidebar.menu')}
            data-testid="user-menu-button"
          >
            <Avatar name={user?.email ?? '?'} className="size-9 text-[11px]" />
          </button>
        </div>
      </header>

      {mobileSearchOpen && (
        <div className="absolute inset-x-0 top-14 z-(--z-topbar) border-b border-(--border) bg-(--bg-card) p-3 md:hidden">
          {searchField}
        </div>
      )}

      <button
        type="button"
        onClick={() => setAddDialog(true)}
        aria-label={t('sidebar.addPersonAria')}
        data-testid="add-person-button"
        className="absolute bottom-4 right-4 z-(--z-dropdown) hidden size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-(--shadow-gold-glow) transition-transform hover:opacity-90 active:scale-95 sm:flex"
      >
        <UserPlus className="size-5" />
      </button>

      <Dialog open={addOpen} onOpenChange={setAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('person.addTitle')}</DialogTitle>
          </DialogHeader>
          {contactsTreeId != null && !viewOnly && currentTree && (
            <div role="radiogroup" aria-label={t('contacts.addToAria')} className="grid grid-cols-2 gap-2" data-testid="add-destination">
              {[false, true].map((contact) => (
                <button
                  key={String(contact)}
                  type="button"
                  role="radio"
                  aria-checked={asContact === contact}
                  // Once saved, the person already is in one of the two.
                  disabled={savedPersonId.current != null}
                  onClick={() => setAsContact(contact)}
                  className={`min-h-14 rounded-xl border px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                    asContact === contact ? 'border-primary bg-(--gold-muted)' : 'border-border hover:bg-muted'
                  }`}
                >
                  <span className="block truncate text-sm font-semibold">{contact ? t('contacts.label') : currentTree.name}</span>
                  <span className="block text-xs text-muted-foreground">{t(contact ? 'contacts.addToContactsHint' : 'contacts.addToFamilyHint')}</span>
                </button>
              ))}
            </div>
          )}
          {viewOnly && contactsTreeId != null && <p className="text-sm text-muted-foreground">{t('contacts.viewerAddsContact')}</p>}
          <PersonForm
            fieldDefinitions={fieldDefinitions}
            groupNames={groupTree(groups).flatMap(({ group, children }) => [group, ...children]).map((g) => g.name)}
            onSubmit={addPerson}
            onCancel={() => setAddDialog(false)}
            isLoading={createPerson.isPending || updatePerson.isPending || createPeriod.isPending}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('sidebar.menu')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <TreeMenu contactsTreeId={contactsTreeId} />
            <MenuSection title={user?.email ?? t('sidebar.accountSection')}>
              <SettingsDialog />
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <LogOut className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                {t('sidebar.signOut')}
              </button>
            </MenuSection>
            <p className="text-center text-xs text-(--text-muted)" data-testid="app-version">
              {__APP_COMMIT__
                ? t('sidebar.versionWithCommit', { version: APP_VERSION, commit: __APP_COMMIT__ })
                : t('sidebar.version', { version: APP_VERSION })}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

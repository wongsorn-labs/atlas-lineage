import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Cake, ChevronRight, Flower2, MapPin, MoreHorizontal, Pencil, Plus, Share2, StickyNote, UserRound, X } from 'lucide-react';
import { INVERSE_TYPE, contactHref, groupLabel, isProfileLinkType, kinshipLabel } from '@wongsorn-labs/atlas-lineage-shared';
import type { KinRole, KnowledgePeriod, Person, RelationshipType } from '@wongsorn-labs/atlas-lineage-shared';
import { AddPeriodDialog } from './AddPeriodDialog';
import { ContactChannelIcon } from './ContactChannelIcon';
import { EditPeriodDialog } from './EditPeriodDialog';
import { MovePersonDialog } from './MovePersonDialog';
import { PersonForm } from './PersonForm';
import { RelationshipForm } from './RelationshipForm';
import { Avatar } from './ui/avatar';
import { Button } from './ui/button';
import { ConfirmDialog } from './ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { useDeletePerson, useTimelinePeople, useUpdatePerson, usePersons } from '../hooks/usePersons';
import { useFieldDefinitions } from '../hooks/useFieldDefinitions';
import { usePeriods } from '../hooks/usePeriods';
import { useCreateRelationship, useDeleteRelationship, useRelationshipsForPerson } from '../hooks/useRelationships';
import { usePersonLink, useUnlinkPersonTree } from '../hooks/usePersonLinks';
import { useSearchContext } from '../hooks/usePeopleSearch';
import { useTree } from '../contexts/TreeContext';
import { ageOf } from '../lib/age';
import { formatPartialDate, toBuddhistYear } from '../lib/formatPartialDate';

/** Parents first, then partners, siblings, and children. */
const RELATION_ORDER: RelationshipType[] = ['parent', 'spouse', 'partner', 'sibling', 'child'];

interface PersonCardProps {
  person: Person;
  /** Select another person (from the relationship list), or null to close after a delete or unlink. */
  onSelect: (person: Person | null) => void;
  /** Leaves out every action that changes data. */
  readOnly?: boolean;
}

const ICON_BUTTON =
  'flex size-10 items-center justify-center rounded-lg text-(--text-muted) outline-none hover:bg-(--muted) hover:text-(--text-primary) focus-visible:ring-3 focus-visible:ring-ring/50';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1 border-b border-dashed border-(--border) px-4 py-3 last:border-b-0">
      <h3 className="text-xs font-semibold text-(--text-muted)">{title}</h3>
      {children}
    </section>
  );
}

const NEW_TAB = { target: '_blank', rel: 'noopener noreferrer' };

/** One detail. With an icon, the label is only a tooltip and for screen readers. */
function Row({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  if (icon) {
    return (
      <div className="grid grid-cols-[1.25rem_1fr] gap-3 py-1 text-sm">
        <dt className="flex h-5 items-center text-(--text-muted)" title={label}>
          {icon}
          <span className="sr-only">{label}</span>
        </dt>
        <dd className="min-w-0 break-words text-(--text-primary)">{children}</dd>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 py-1 text-sm">
      <dt className="text-(--text-muted)">{label}</dt>
      <dd className="min-w-0 break-words text-(--text-primary)">{children}</dd>
    </div>
  );
}

export function PersonCard({ person, onSelect, readOnly: sample = false }: PersonCardProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const [editOpen, setEditOpen] = useState(false);
  const [relOpen, setRelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [relToDelete, setRelToDelete] = useState<{ id: number; name: string } | null>(null);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<KnowledgePeriod | null>(null);
  // The remove buttons stay hidden until asked for, so they are not beside every relative all the time.
  const [removingRelations, setRemovingRelations] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const { trees, currentTreeId, setCurrentTreeId } = useTree();
  const { data: openPersons } = usePersons(currentTreeId);
  const { data: timelinePeople } = useTimelinePeople();
  // Someone picked on the timeline or found by search may be a contact, or in another Family:
  // their card then works on the tree the user sees them through instead of the open one.
  const known = timelinePeople?.find((p) => p.id === person.id);
  const elsewhere = known && !openPersons?.some((p) => p.id === person.id) ? known : null;
  const treeId = elsewhere?.viaTreeId ?? currentTreeId;
  const isContact = elsewhere?.isContact ?? false;
  const readOnly = sample || (!isContact && trees.find((tree) => tree.id === treeId)?.role === 'viewer');
  const deletePerson = useDeletePerson(treeId);
  const updatePerson = useUpdatePerson(treeId);
  const createRel = useCreateRelationship(treeId);
  const deleteRel = useDeleteRelationship(treeId);
  const { data: allPersons = [] } = usePersons(treeId);
  const { data: fieldDefinitions = [] } = useFieldDefinitions(treeId);
  const { data: allPeriods = [] } = usePeriods();
  const searchContext = useSearchContext(treeId);
  const { data: relationships = [], isSuccess: relationshipsLoaded } = useRelationshipsForPerson(person.id, treeId);

  const isLinked = treeId != null && person.treeId !== treeId;
  const { data: link } = usePersonLink(treeId, person.id, isLinked);
  const unlinkPersonTree = useUnlinkPersonTree();

  const handleDelete = () => {
    deletePerson.mutate(person.id);
    onSelect(null);
  };

  // The nickname is what people actually call this person, so it leads; the full name sits under it.
  const shownName = person.nickname ?? person.name;
  const fullName = person.name !== shownName ? person.name : null;
  const year = (y: number) => (buddhistEra ? toBuddhistYear(y) : y);
  const periodText = (p: KnowledgePeriod) => (
    <>
      <span className="min-w-0 truncate text-(--text-primary)">{groupLabel(p.groupName, p.parentGroupName)}</span>
      <span className="text-(--text-muted)">
        {year(p.fromYear)} – {p.toYear == null ? t('timeline.ongoing') : year(p.toYear)}
      </span>
    </>
  );

  const born = person.birthYear
    ? formatPartialDate({ year: person.birthYear, month: person.birthMonth, day: person.birthDay, time: person.birthTime, buddhistEra })
    : null;
  const died = person.deathYear
    ? formatPartialDate({ year: person.deathYear, month: person.deathMonth, day: person.deathDay, time: person.deathTime, buddhistEra })
    : null;

  const age = ageOf(person);
  const ageText = age && t(
    person.deathYear != null
      ? (age.approximate ? 'person.ageAtDeathAbout' : 'person.ageAtDeath')
      : (age.approximate ? 'person.ageAbout' : 'person.age'),
    { count: age.years },
  );
  const ageNote = ageText && <span className="text-(--text-muted)" data-testid="person-age"> ({ageText})</span>;
  const channels = (person.contactChannels ?? []).map((channel) => ({
    channel,
    href: contactHref(channel),
    name: t(`contactChannel.types.${channel.type}`),
    shown: channel.value.replace(/^https?:\/\/(www\.)?/i, ''),
  }));
  // A social profile is only ever opened, so its logo is enough; a number, address or LINE ID is also read.
  const profiles = channels.filter(({ channel, href }) => href && isProfileLinkType(channel.type));
  const channelRows = channels.filter((c) => !profiles.includes(c));

  // Custom fields in the group's own order, only the ones with a value. The server already hides restricted ones from viewers.
  const customRows: { label: string; value: string }[] = [];
  for (const def of fieldDefinitions) {
    const value = person.attributes?.[def.key];
    if (value === null || value === undefined || value === '') continue;
    customRows.push({ label: def.label, value: String(value) });
  }

  const periods = allPeriods.filter((p) => p.personId === person.id);

  const relationRows = relationships
    .map((rel) => {
      const otherId = rel.personId === person.id ? rel.relatedPersonId : rel.personId;
      const other = allPersons.find((p) => p.id === otherId) ?? null;
      const role = (rel.personId === person.id ? INVERSE_TYPE[rel.type] : rel.type) as RelationshipType;
      const label = buddhistEra
        ? kinshipLabel(role as KinRole, other?.gender ?? null, null)
        : t(`relationship.types.${role}`);
      return { rel, other, role, label };
    })
    .sort((a, b) => RELATION_ORDER.indexOf(a.role) - RELATION_ORDER.indexOf(b.role));

  const removing = removingRelations && !readOnly;

  const hasBasics = Boolean(person.gender && person.gender !== 'unspecified') || born || died || person.birthPlace || person.notes;

  return (
    <>
      <article
        data-testid="person-card"
        aria-label={shownName}
        className="rounded-xl border border-(--border) bg-(--bg-card) shadow-md"
      >
        {/* Sticky so the name and the actions stay visible when the card is taller than its panel. */}
        <header className="sticky top-0 z-10 rounded-t-xl border-b border-dashed border-(--border) bg-(--bg-card) p-4">
          <div className="flex items-center gap-4">
            <Avatar name={shownName} photo={person.photo} className="size-16 text-xl" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-semibold leading-tight text-(--text-primary)">{shownName}</h2>
              {fullName && <p className="truncate text-sm text-(--text-muted)">{fullName}</p>}
              {person.jobTitle && <p className="line-clamp-2 text-sm text-(--text-primary)" data-testid="person-job-title">{person.jobTitle}</p>}
              {isLinked && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-(--text-muted)" data-testid="shared-person-badge">
                  <Share2 className="size-3.5" aria-hidden="true" />
                  {t('tree.sharedBadge')}
                </p>
              )}
              {elsewhere && (
                <p className="mt-1 text-xs text-(--text-muted)" data-testid="person-origin">
                  {isContact ? t('contacts.label') : elsewhere.familyName}
                  {!isContact && (
                    <button
                      type="button"
                      onClick={() => setCurrentTreeId(elsewhere.viaTreeId)}
                      className="ml-2 rounded-sm font-medium text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {t('contacts.openFamily')}
                    </button>
                  )}
                </p>
              )}
            </div>
            <div className="-mt-2 -mr-2 flex self-start">
              {!readOnly && (
                <DropdownMenu>
                  <DropdownMenuTrigger className={ICON_BUTTON} aria-label={t('person.moreAria', { name: shownName })} data-testid="person-more-button">
                    <MoreHorizontal className="size-5" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {relationRows.length > 0 && (
                      <DropdownMenuItem onClick={() => setRemovingRelations(true)} data-testid="remove-relationships-item">
                        {t('person.removeRelationsAction')}
                      </DropdownMenuItem>
                    )}
                    {!isLinked && relationshipsLoaded && relationships.length === 0 && (
                      <DropdownMenuItem onClick={() => setMoveOpen(true)} data-testid="move-person-button">
                        {t(isContact ? 'contacts.moveInAction' : 'contacts.moveOutAction')}
                      </DropdownMenuItem>
                    )}
                    {isLinked ? (
                      <DropdownMenuItem className="text-destructive" onClick={() => setUnlinkOpen(true)} disabled={!link} data-testid="unlink-person-button">
                        {t('person.unlinkAction')}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem className="text-destructive" onClick={() => setDeleteOpen(true)} data-testid="delete-person-button">
                        {t('person.deleteAction')}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <button type="button" className={ICON_BUTTON} onClick={() => onSelect(null)} aria-label={t('person.closeCard')}>
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
          {!readOnly && (
            <div className="mt-4 flex gap-2">
              {!isLinked && (
                <Button type="button" className="h-10 min-w-0 flex-1" onClick={() => setEditOpen(true)} data-testid="edit-person-button" aria-label={t('person.editAria', { name: shownName })}>
                  {t('person.editAction')}
                </Button>
              )}
              {!isContact && (
                <Button type="button" variant="outline" className="h-10 min-w-0 flex-1" onClick={() => setRelOpen(true)} data-testid="add-relationship-button" aria-label={t('relationship.manageAria', { name: shownName })}>
                  {t('person.addRelationAction')}
                </Button>
              )}
            </div>
          )}
        </header>

        {hasBasics && (
          <Section title={t('person.sectionBasics')}>
            <dl>
              {person.gender && person.gender !== 'unspecified' && (
                <Row label={t('person.gender')} icon={<UserRound className="size-4" aria-hidden="true" />}>{t(`person.genders.${person.gender}`)}</Row>
              )}
              {born && <Row label={t('person.born')} icon={<Cake className="size-4" aria-hidden="true" />}>{born}{!died && ageNote}</Row>}
              {died && <Row label={t('person.died')} icon={<Flower2 className="size-4" aria-hidden="true" />}>{t('person.diedOn', { date: died })}{ageNote}</Row>}
              {person.birthPlace && <Row label={t('person.birthPlace')} icon={<MapPin className="size-4" aria-hidden="true" />}>{person.birthPlace}</Row>}
              {person.notes && <Row label={t('person.notes')} icon={<StickyNote className="size-4" aria-hidden="true" />}><span className="whitespace-pre-line">{person.notes}</span></Row>}
            </dl>
          </Section>
        )}

        {channels.length > 0 && (
          <Section title={t('person.sectionContact')}>
            <dl>
              {channelRows.map(({ channel, href, name, shown }, index) => (
                <Row key={index} label={name} icon={<ContactChannelIcon type={channel.type} className="size-4" />}>
                  {href ? (
                    <a
                      href={href}
                      // A phone or mail link opens its app, so only web links need a tab of their own.
                      {...(href.startsWith('http') ? NEW_TAB : {})}
                      className="rounded-sm text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {shown}
                    </a>
                  ) : shown}
                  {channel.label && <span className="block text-xs text-(--text-muted)">{channel.label}</span>}
                </Row>
              ))}
            </dl>
            {profiles.length > 0 && (
              <ul className="-mx-2 flex flex-wrap gap-1">
                {profiles.map(({ channel, href, name, shown }, index) => (
                  <li key={index}>
                    <a
                      href={href!}
                      {...NEW_TAB}
                      aria-label={[name, channel.label, shown].filter(Boolean).join(', ')}
                      title={shown}
                      className="flex h-10 min-w-10 items-center justify-center gap-2 rounded-lg px-2.5 text-xs text-(--text-primary) outline-none hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <ContactChannelIcon type={channel.type} className="size-5 shrink-0" />
                      {channel.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {customRows.length > 0 && (
          <Section title={t('person.sectionMore')}>
            <dl>
              {customRows.map((row) => (
                <Row key={row.label} label={row.label}>{row.value}</Row>
              ))}
            </dl>
          </Section>
        )}

        {relationRows.length > 0 && (
          <Section title={t('person.sectionRelations')}>
            <ul>
              {relationRows.map(({ rel, other, label }) => {
                const badge = <span className="shrink-0 text-(--text-muted)" data-testid="relationship-badge">{label}</span>;
                return (
                  <li key={rel.id} className="flex items-center gap-2 text-sm">
                    {other ? (
                      <button
                        type="button"
                        onClick={() => onSelect(other)}
                        className="-mx-2 flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                      >
                        <Avatar name={other.nickname ?? other.name} photo={other.photo} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{other.nickname ?? other.name}</span>
                        {badge}
                        {!removing && <ChevronRight className="size-4 shrink-0 text-(--text-muted)" aria-hidden="true" />}
                      </button>
                    ) : (
                      <span className="flex min-h-12 flex-1 items-center justify-between gap-3 text-(--text-muted)">—{badge}</span>
                    )}
                    {removing && (
                      <button
                        type="button"
                        onClick={() => setRelToDelete({ id: rel.id, name: other ? (other.nickname ?? other.name) : '' })}
                        className="min-h-10 shrink-0 rounded-md px-2 text-xs text-destructive hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                        aria-label={other ? t('relationship.deleteAria', { name: other.nickname ?? other.name }) : t('relationship.deleteAriaUnknown')}
                        data-testid="delete-relationship-button"
                      >
                        {t('person.removeRelation')}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {removing && (
              <Button type="button" variant="outline" className="mt-1 h-10 w-full" onClick={() => setRemovingRelations(false)}>
                {t('person.removeRelationsDone')}
              </Button>
            )}
          </Section>
        )}

        {(periods.length > 0 || !sample) && (
          <Section title={t('person.sectionKnown')}>
            <ul>
              {periods.map((p) => (
                <li key={p.id} className="text-sm">
                  {sample ? (
                    <span className="grid grid-cols-[1fr_auto] gap-3 py-1">{periodText(p)}</span>
                  ) : (
                    <button
                      type="button"
                      className="-mx-2 grid min-h-10 w-[calc(100%+1rem)] grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg px-2 text-left outline-none hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50"
                      onClick={() => setEditingPeriod(p)}
                      data-testid="edit-period-button"
                    >
                      {periodText(p)}
                      <Pencil className="size-3.5 text-(--text-muted)" aria-label={t('timeline.edit')} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {/* The timeline is the user's own, so a viewer of the Family can add to it too. */}
            {!sample && (
              <AddPeriodDialog
                open={periodOpen}
                onOpenChange={setPeriodOpen}
                person={person}
                trigger={
                  <button type="button" className="flex min-h-10 items-center gap-2 rounded-md text-sm font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50" data-testid="add-known-button">
                    <Plus className="size-4" aria-hidden="true" />
                    {t('person.addKnown')}
                  </button>
                }
              />
            )}
          </Section>
        )}
      </article>

      {editingPeriod && (
        <EditPeriodDialog period={editingPeriod} personName={shownName} onClose={() => setEditingPeriod(null)} />
      )}

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">{t('person.editTitle', { name: shownName })}</DialogTitle>
          </DialogHeader>
          <PersonForm
            initial={person}
            fieldDefinitions={fieldDefinitions}
            onSubmit={async (values) => {
              await updatePerson.mutateAsync({ id: person.id, data: values });
              setEditOpen(false);
            }}
            onCancel={() => setEditOpen(false)}
            isLoading={updatePerson.isPending}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={relOpen} onOpenChange={setRelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">{t('relationship.addTitle', { name: shownName })}</DialogTitle>
          </DialogHeader>
          <RelationshipForm
            currentPerson={person}
            allPersons={allPersons}
            searchContext={searchContext}
            onSubmit={async (values) => {
              await createRel.mutateAsync({
                // The form asks what the other person is to this one, and a row's type is personId's role.
                personId: values.otherPersonId,
                relatedPersonId: person.id,
                type: values.type,
                side: values.side,
              });
              setRelOpen(false);
            }}
            onCancel={() => setRelOpen(false)}
            isLoading={createRel.isPending}
          />
        </DialogContent>
      </Dialog>

      {moveOpen && <MovePersonDialog person={person} to={isContact ? 'family' : 'contacts'} onClose={() => setMoveOpen(false)} />}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('person.deleteConfirm', { name: person.name })}
        description={t(isContact ? 'contacts.deleteWarning' : 'person.deleteWarning')}
        confirmLabel={t('person.deleteButton')}
        cancelLabel={t('person.cancel')}
        onConfirm={handleDelete}
        isLoading={deletePerson.isPending}
      />

      <ConfirmDialog
        open={relToDelete !== null}
        onOpenChange={(open) => { if (!open) setRelToDelete(null); }}
        title={t('relationship.deleteConfirmTitle')}
        description={relToDelete?.name ? t('relationship.deleteAria', { name: relToDelete.name }) : undefined}
        confirmLabel={t('relationship.deleteButton')}
        cancelLabel={t('relationship.cancel')}
        onConfirm={() => { if (relToDelete) deleteRel.mutate(relToDelete.id); }}
        isLoading={deleteRel.isPending}
      />

      <ConfirmDialog
        open={unlinkOpen}
        onOpenChange={setUnlinkOpen}
        title={t('tree.unlinkConfirmTitle', { name: person.name })}
        description={t('tree.unlinkConfirmWarning')}
        confirmLabel={t('tree.unlinkButton')}
        cancelLabel={t('person.cancel')}
        onConfirm={() => { if (link) unlinkPersonTree.mutate(link.id); onSelect(null); }}
        isLoading={unlinkPersonTree.isPending}
      />
    </>
  );
}

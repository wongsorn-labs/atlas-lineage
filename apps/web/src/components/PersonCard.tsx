import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share2 } from 'lucide-react';
import { kinshipLabel } from '@wongsorn-labs/atlas-lineage-shared';
import type { KinRole, Person, RelationshipType } from '@wongsorn-labs/atlas-lineage-shared';
import { PersonForm } from './PersonForm';
import { RelationshipForm } from './RelationshipForm';
import { Avatar } from './ui/avatar';
import { Button } from './ui/button';
import { ConfirmDialog } from './ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { useDeletePerson, useUpdatePerson, usePersons } from '../hooks/usePersons';
import { useFieldDefinitions } from '../hooks/useFieldDefinitions';
import { usePeriods } from '../hooks/usePeriods';
import { useCreateRelationship, useDeleteRelationship, useRelationshipsForPerson } from '../hooks/useRelationships';
import { usePersonLink, useUnlinkPersonTree } from '../hooks/usePersonLinks';
import { useTree } from '../contexts/TreeContext';
import { formatPartialDate, toBuddhistYear } from '../lib/formatPartialDate';

const INVERSE_TYPE: Record<RelationshipType, RelationshipType> = {
  parent: 'child',
  child: 'parent',
  sibling: 'sibling',
  spouse: 'spouse',
  partner: 'partner',
};

/** Parents first, then partners, siblings, and children. */
const RELATION_ORDER: RelationshipType[] = ['parent', 'spouse', 'partner', 'sibling', 'child'];

interface PersonCardProps {
  person: Person;
  /** Select another person (from the relationship list), or null to close after a delete or unlink. */
  onSelect: (person: Person | null) => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1 border-t border-dashed border-(--border) px-4 py-3">
      <h3 className="text-xs font-semibold text-(--text-muted)">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-3 py-1 text-sm">
      <dt className="text-(--text-muted)">{label}</dt>
      <dd className="min-w-0 break-words text-(--text-primary)">{children}</dd>
    </div>
  );
}

export function PersonCard({ person, onSelect }: PersonCardProps) {
  const { t, i18n } = useTranslation();
  const buddhistEra = i18n.language === 'th';
  const [editOpen, setEditOpen] = useState(false);
  const [relOpen, setRelOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [relToDelete, setRelToDelete] = useState<{ id: number; name: string } | null>(null);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const { currentTreeId } = useTree();
  const deletePerson = useDeletePerson(currentTreeId);
  const updatePerson = useUpdatePerson(currentTreeId);
  const createRel = useCreateRelationship(currentTreeId);
  const deleteRel = useDeleteRelationship(currentTreeId);
  const { data: allPersons = [] } = usePersons(currentTreeId);
  const { data: fieldDefinitions = [] } = useFieldDefinitions(currentTreeId);
  const { data: allPeriods = [] } = usePeriods(currentTreeId);
  const { data: relationships = [] } = useRelationshipsForPerson(person.id, currentTreeId);

  const isLinked = currentTreeId != null && person.treeId !== currentTreeId;
  const { data: link } = usePersonLink(currentTreeId, person.id, isLinked);
  const unlinkPersonTree = useUnlinkPersonTree();

  const handleDelete = () => {
    deletePerson.mutate(person.id);
    onSelect(null);
  };

  // The nickname is what people actually call this person, so it leads; the full name sits under it.
  const shownName = person.nickname ?? person.name;
  const fullName = person.name !== shownName ? person.name : null;
  const year = (y: number) => (buddhistEra ? toBuddhistYear(y) : y);

  const born = person.birthYear
    ? formatPartialDate({ year: person.birthYear, month: person.birthMonth, day: person.birthDay, time: person.birthTime, buddhistEra })
    : null;
  const died = person.deathYear
    ? formatPartialDate({ year: person.deathYear, month: person.deathMonth, day: person.deathDay, time: person.deathTime, buddhistEra })
    : null;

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

  const hasBasics = Boolean(person.gender && person.gender !== 'unspecified') || born || died || person.birthPlace || person.notes;

  return (
    <>
      <article
        data-testid="person-card"
        aria-label={shownName}
        className="rounded-xl border border-(--border) bg-(--bg-card) shadow-md"
      >
        <header className="flex items-center gap-4 p-4">
          <Avatar name={shownName} photo={person.photo} className="size-16 text-xl" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold leading-tight text-(--text-primary)">{shownName}</h2>
            {fullName && <p className="truncate text-sm text-(--text-muted)">{fullName}</p>}
            {isLinked && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs text-(--text-muted)" data-testid="shared-person-badge">
                <Share2 className="size-3.5" aria-hidden="true" />
                {t('tree.sharedBadge')}
              </p>
            )}
          </div>
        </header>

        {hasBasics && (
          <Section title={t('person.sectionBasics', { defaultValue: 'ข้อมูลทั่วไป' })}>
            <dl>
              {person.gender && person.gender !== 'unspecified' && (
                <Row label={t('person.gender')}>{t(`person.genders.${person.gender}`)}</Row>
              )}
              {born && <Row label={t('person.born', { defaultValue: 'เกิด' })}>{born}</Row>}
              {died && <Row label={t('person.died', { defaultValue: 'ถึงแก่กรรม' })}>{died}</Row>}
              {person.birthPlace && <Row label={t('person.birthPlace')}>{person.birthPlace}</Row>}
              {person.notes && <Row label={t('person.notes')}><span className="whitespace-pre-line">{person.notes}</span></Row>}
            </dl>
          </Section>
        )}

        {customRows.length > 0 && (
          <Section title={t('person.sectionMore', { defaultValue: 'ข้อมูลเพิ่มเติม' })}>
            <dl>
              {customRows.map((row) => (
                <Row key={row.label} label={row.label}>{row.value}</Row>
              ))}
            </dl>
          </Section>
        )}

        {periods.length > 0 && (
          <Section title={t('person.sectionKnown', { defaultValue: 'ช่วงเวลาที่รู้จัก' })}>
            <ul>
              {periods.map((p) => (
                <li key={p.id} className="grid grid-cols-[1fr_auto] gap-3 py-1 text-sm">
                  <span className="min-w-0 truncate text-(--text-primary)">{p.groupName}</span>
                  <span className="text-(--text-muted)">
                    {year(p.fromYear)} – {p.toYear == null ? t('timeline.ongoing', { defaultValue: 'ปัจจุบัน' }) : year(p.toYear)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {relationRows.length > 0 && (
          <Section title={t('person.sectionRelations', { defaultValue: 'ความสัมพันธ์' })}>
            <ul>
              {relationRows.map(({ rel, other, label }) => (
                <li key={rel.id} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 py-0.5 text-sm">
                  <span className="text-(--text-muted)" data-testid="relationship-badge">{label}</span>
                  {other ? (
                    <button
                      type="button"
                      onClick={() => onSelect(other)}
                      className="min-h-10 min-w-0 truncate rounded-md text-left text-(--text-primary) underline decoration-dotted underline-offset-4 hover:bg-(--muted) focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                    >
                      {other.nickname ?? other.name}
                    </button>
                  ) : (
                    <span className="text-(--text-muted)">—</span>
                  )}
                  <button
                    type="button"
                    onClick={() => setRelToDelete({ id: rel.id, name: other?.name ?? '' })}
                    className="min-h-10 rounded-md px-2 text-xs text-(--text-muted) hover:bg-(--muted) hover:text-red-500 focus-visible:ring-3 focus-visible:ring-ring/50 outline-none"
                    aria-label={other ? t('relationship.deleteAria', { name: other.name }) : t('relationship.deleteAriaUnknown')}
                    data-testid="delete-relationship-button"
                  >
                    {t('person.removeRelation', { defaultValue: 'ลบ' })}
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* Sticky so Edit and Delete stay visible when the card is taller than the screen. */}
        <footer className="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-b-xl border-t border-dashed border-(--border) bg-(--bg-card) p-3">
          {!isLinked && (
            <Button type="button" variant="outline" className="h-10" onClick={() => setEditOpen(true)} data-testid="edit-person-button" aria-label={t('person.editAria', { name: person.name })}>
              {t('person.editAction', { defaultValue: 'แก้ไข' })}
            </Button>
          )}
          <Button type="button" variant="outline" className="h-10" onClick={() => setRelOpen(true)} data-testid="add-relationship-button" aria-label={t('relationship.manageAria', { name: person.name })}>
            {t('person.addRelationAction', { defaultValue: 'เพิ่มความสัมพันธ์' })}
          </Button>
          {isLinked ? (
            <Button
              type="button"
              variant="ghost"
              className="ml-auto h-10 text-red-500"
              onClick={() => setUnlinkOpen(true)}
              data-testid="unlink-person-button"
              disabled={!link}
              aria-label={t('tree.unlinkAria', { name: person.name })}
            >
              {t('person.unlinkAction', { defaultValue: 'เลิกเชื่อม' })}
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="ml-auto h-10 text-red-500"
              onClick={() => setDeleteOpen(true)}
              data-testid="delete-person-button"
              aria-label={t('person.deleteAria', { name: person.name })}
            >
              {t('person.deleteAction', { defaultValue: 'ลบคนนี้' })}
            </Button>
          )}
        </footer>
      </article>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display">{t('person.editTitle', { name: person.name })}</DialogTitle>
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
            <DialogTitle className="font-display">{t('relationship.addTitle', { name: person.name })}</DialogTitle>
          </DialogHeader>
          <RelationshipForm
            currentPerson={person}
            allPersons={allPersons}
            onSubmit={async (values) => {
              await createRel.mutateAsync({
                personId: person.id,
                relatedPersonId: Number(values.relatedPersonId),
                type: values.type,
                side: values.side ?? null,
              });
              setRelOpen(false);
            }}
            onCancel={() => setRelOpen(false)}
            isLoading={createRel.isPending}
          />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t('person.deleteConfirm', { name: person.name })}
        description={t('person.deleteWarning')}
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

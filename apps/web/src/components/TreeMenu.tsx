import { useTranslation } from 'react-i18next';
import { useTree } from '../contexts/TreeContext';
import { CreateTreeDialog } from './CreateTreeDialog';
import { EditTreeDialog } from './EditTreeDialog';
import { FieldDefinitionsDialog } from './FieldDefinitionsDialog';
import { LinkPersonDialog } from './LinkPersonDialog';
import { MembersDialog } from './MembersDialog';
import { PendingLinkRequestsDialog } from './PendingLinkRequestsDialog';
import { TrashDialog } from './TrashDialog';

/** A titled block of rows in the user menu. */
export function MenuSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="truncate px-2 pb-1 text-sm font-semibold">{title}</h3>
      <div className="border-t border-border pt-1">{children}</div>
    </section>
  );
}

/** The user menu's rows for the open tree, then the ones for every tree. The top bar switches trees. */
export function TreeMenu({ contactsTreeId = null }: { contactsTreeId?: number | null }) {
  const { t } = useTranslation();
  const { currentTree } = useTree();

  return (
    <>
      {currentTree && (
        <MenuSection title={currentTree.name}>
          <MembersDialog tree={currentTree} />
          <FieldDefinitionsDialog treeId={currentTree.id} canEdit={currentTree.role === 'owner'} />
          <LinkPersonDialog tree={currentTree} />
          <EditTreeDialog tree={currentTree} />
        </MenuSection>
      )}
      {contactsTreeId != null && (
        <MenuSection title={t('contacts.label')}>
          <FieldDefinitionsDialog treeId={contactsTreeId} canEdit />
        </MenuSection>
      )}
      <MenuSection title={t('sidebar.allTreesSection')}>
        <CreateTreeDialog />
        <PendingLinkRequestsDialog />
        <TrashDialog />
      </MenuSection>
    </>
  );
}

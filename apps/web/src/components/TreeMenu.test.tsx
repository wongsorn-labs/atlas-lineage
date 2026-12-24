import { render, screen } from '@testing-library/react';
import { TreeMenu } from './TreeMenu';
import { useTree } from '../contexts/TreeContext';
import type { FamilyTreeMembership } from '@wongsorn-labs/atlas-lineage-shared';

vi.mock('../contexts/TreeContext', () => ({ useTree: vi.fn() }));

vi.mock('./CreateTreeDialog', () => ({
  CreateTreeDialog: () => <div data-testid="create-tree-dialog" />,
}));
vi.mock('./EditTreeDialog', () => ({
  EditTreeDialog: ({ tree }: { tree: FamilyTreeMembership }) => (
    <div data-testid="edit-tree-dialog" data-tree-id={tree.id} />
  ),
}));
vi.mock('./MembersDialog', () => ({
  MembersDialog: ({ tree }: { tree: FamilyTreeMembership }) => (
    <div data-testid="members-dialog" data-tree-id={tree.id} />
  ),
}));
vi.mock('./FieldDefinitionsDialog', () => ({ FieldDefinitionsDialog: () => <div data-testid="fields-dialog" /> }));
vi.mock('./PendingLinkRequestsDialog', () => ({ PendingLinkRequestsDialog: () => <div data-testid="pending-dialog" /> }));
vi.mock('./TrashDialog', () => ({
  TrashDialog: () => <div data-testid="trash-dialog" />,
}));
vi.mock('./LinkPersonDialog', () => ({
  LinkPersonDialog: ({ tree }: { tree: FamilyTreeMembership }) => (
    <div data-testid="link-person-dialog" data-tree-id={tree.id} />
  ),
}));

const trees: FamilyTreeMembership[] = [
  { id: 1, name: 'Tree A', description: null, ownerId: '1', createdAt: '', updatedAt: '', role: 'owner' },
  { id: 2, name: 'Tree B', description: null, ownerId: '1', createdAt: '', updatedAt: '', role: 'viewer' },
];

describe('TreeMenu', () => {
  it('titles the open tree rows with its name, and offers the rows for every tree', () => {
    vi.mocked(useTree).mockReturnValue({
      trees, currentTree: trees[0], currentTreeId: 1, isLoading: false, setCurrentTreeId: vi.fn(),
    });

    render(<TreeMenu />);

    expect(screen.getByRole('heading', { name: 'Tree A' })).toBeInTheDocument();
    expect(screen.getByTestId('create-tree-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('edit-tree-dialog')).toHaveAttribute('data-tree-id', '1');
    expect(screen.getByTestId('members-dialog')).toHaveAttribute('data-tree-id', '1');
  });

  it('does not render the edit/members dialogs when no tree is selected', () => {
    vi.mocked(useTree).mockReturnValue({
      trees: [], currentTree: null, currentTreeId: null, isLoading: false, setCurrentTreeId: vi.fn(),
    });

    render(<TreeMenu />);

    expect(screen.queryByTestId('edit-tree-dialog')).not.toBeInTheDocument();
    expect(screen.queryByTestId('members-dialog')).not.toBeInTheDocument();
  });
});

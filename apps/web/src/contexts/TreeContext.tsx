import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { useAuth } from './AuthContext';
import type { FamilyTreeMembership } from '@wongsorn-labs/atlas-lineage-shared';

const STORAGE_KEY = 'currentTreeId';

export interface TreeContextValue {
  trees: FamilyTreeMembership[];
  currentTree: FamilyTreeMembership | null;
  currentTreeId: number | null;
  isLoading: boolean;
  setCurrentTreeId: (id: number) => void;
}

/** Exported so the home page can show the real views on its own sample tree. */
export const TreeContext = createContext<TreeContextValue | null>(null);

export function TreeProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [currentTreeId, setCurrentTreeIdState] = useState<number | null>(null);

  // The timeline is private to one user, and is cached without a user id.
  const queryClient = useQueryClient();
  const lastUserId = useRef(user?.id);
  useEffect(() => {
    if (lastUserId.current && lastUserId.current !== user?.id) queryClient.removeQueries();
    lastUserId.current = user?.id;
  }, [user?.id, queryClient]);

  const treesQuery = useQuery({
    queryKey: ['trees', user?.id],
    queryFn: api.trees.list,
    enabled: !!user,
  });

  const trees = treesQuery.data ?? [];

  useEffect(() => {
    if (trees.length === 0) return;
    if (currentTreeId != null && trees.some((tree) => tree.id === currentTreeId)) return;

    // Primary tree always wins as the initial pick for a fresh session. Once
    // the user switches trees mid-session, localStorage tracks that choice
    // for the rest of the session, but the *next* sign-in resets to primary.
    const primary = trees.find((tree) => tree.id === user?.primaryTreeId);
    if (primary) {
      setCurrentTreeIdState(primary.id);
      return;
    }
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    const remembered = trees.find((tree) => tree.id === stored);
    setCurrentTreeIdState(remembered ? remembered.id : trees[0].id);
  }, [trees, currentTreeId, user?.primaryTreeId]);

  const setCurrentTreeId = (id: number) => {
    setCurrentTreeIdState(id);
    localStorage.setItem(STORAGE_KEY, String(id));
  };

  const currentTree = trees.find((tree) => tree.id === currentTreeId) ?? null;

  return (
    <TreeContext.Provider
      value={{ trees, currentTree, currentTreeId, isLoading: treesQuery.isLoading, setCurrentTreeId }}
    >
      {children}
    </TreeContext.Provider>
  );
}

export function useTree() {
  const ctx = useContext(TreeContext);
  if (!ctx) throw new Error('useTree must be used within TreeProvider');
  return ctx;
}

import { useLayoutEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TimelinePerson } from '@wongsorn-labs/atlas-lineage-shared';
import { TreeContext, type TreeContextValue } from '@/contexts/TreeContext';
import { buildSampleTree, sampleHierarchy, type SampleTree } from './sampleTree';

/**
 * A query cache already holding every answer the views ask for, in both
 * languages, so none of them calls the API. It is one client for the page's
 * whole life because a mounted `useQuery` keeps the client it started with.
 */
function sampleQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity, retry: false } },
  });
  for (const sample of [buildSampleTree('en'), buildSampleTree('th')]) {
    const treeId = sample.tree.id;
    client.setQueryData(['field-definitions', treeId], sample.fieldDefinitions);
    client.setQueryData(['persons', treeId], sample.persons);
    for (const person of sample.persons) {
      client.setQueryData(['hierarchy', treeId, person.id], sampleHierarchy(sample, person.id));
      client.setQueryData(
        ['relationships', treeId, 'person', person.id],
        sample.relationships.filter((r) => r.personId === person.id || r.relatedPersonId === person.id),
      );
    }
  }
  return client;
}

/** The timeline is one per user, not per tree, so its cached data follows the language. */
function setSampleTimeline(client: QueryClient, sample: SampleTree) {
  client.setQueryData(['groups'], sample.groups);
  client.setQueryData(['periods'], sample.periods);
  const relatives = new Set(sample.family.map((person) => person.id));
  client.setQueryData<TimelinePerson[]>(
    ['timeline-people'],
    sample.persons.map((person) => {
      const isContact = !relatives.has(person.id);
      return { ...person, viaTreeId: sample.tree.id, familyName: isContact ? null : sample.tree.name, isContact };
    }),
  );
}

/** Lets the app's own views and hooks run on the sample tree, read-only and offline. */
export function SampleTreeProvider({ sample, children }: { sample: SampleTree; children: React.ReactNode }) {
  const [client] = useState(() => {
    const created = sampleQueryClient();
    setSampleTimeline(created, sample);
    return created;
  });
  useLayoutEffect(() => setSampleTimeline(client, sample), [client, sample]);
  const tree = useMemo<TreeContextValue>(
    () => ({
      trees: [sample.tree],
      currentTree: sample.tree,
      currentTreeId: sample.tree.id,
      isLoading: false,
      setCurrentTreeId: () => {},
    }),
    [sample],
  );
  return (
    <QueryClientProvider client={client}>
      <TreeContext.Provider value={tree}>{children}</TreeContext.Provider>
    </QueryClientProvider>
  );
}

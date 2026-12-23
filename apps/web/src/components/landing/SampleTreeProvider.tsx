import { useMemo } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TreeContext, type TreeContextValue } from '@/contexts/TreeContext';
import { SAMPLE_TREE_ID, sampleHierarchy, type SampleTree } from './sampleTree';

/** A query cache already holding every answer the views ask for, so none of them calls the API. */
function sampleQueryClient(sample: SampleTree): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity, retry: false } },
  });
  client.setQueryData(['field-definitions', SAMPLE_TREE_ID], sample.fieldDefinitions);
  client.setQueryData(['groups', SAMPLE_TREE_ID], sample.groups);
  client.setQueryData(['periods', SAMPLE_TREE_ID], sample.periods);
  for (const person of sample.persons) {
    client.setQueryData(['hierarchy', SAMPLE_TREE_ID, person.id], sampleHierarchy(sample, person.id));
  }
  return client;
}

/** Lets the app's own views and hooks run on the sample tree, read-only and offline. */
export function SampleTreeProvider({ sample, children }: { sample: SampleTree; children: React.ReactNode }) {
  const client = useMemo(() => sampleQueryClient(sample), [sample]);
  const tree = useMemo<TreeContextValue>(
    () => ({
      trees: [sample.tree],
      currentTree: sample.tree,
      currentTreeId: SAMPLE_TREE_ID,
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

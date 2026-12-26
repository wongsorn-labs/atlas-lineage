import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CalendarFeed, CalendarFeedSettings } from '@wongsorn-labs/atlas-lineage-shared';
import { api } from '../api/client';

const KEY = ['calendar-feed'] as const;

/** The signed-in user's calendar link, or null when they have none. */
export function useCalendarFeed() {
  return useQuery({ queryKey: KEY, queryFn: async () => (await api.calendar.feed()).feed });
}

/** Everything the user can do to their calendar link. Each answers with the link as it is afterwards. */
export type CalendarFeedChange = { do: 'save'; settings: CalendarFeedSettings } | { do: 'replace' } | { do: 'turnOff' };

export function useChangeCalendarFeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (change: CalendarFeedChange): Promise<CalendarFeed | null> => {
      if (change.do === 'save') return (await api.calendar.save(change.settings)).feed;
      if (change.do === 'replace') return (await api.calendar.replaceLink()).feed;
      await api.calendar.turnOff();
      return null;
    },
    onSuccess: (feed) => qc.setQueryData(KEY, feed),
  });
}

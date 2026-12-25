import type { TFunction } from 'i18next';
import type { MatchReason } from '@wongsorn-labs/atlas-lineage-shared';

export {
  compareByNickname, displayName, groupIdsByPerson, groupNamesByPerson, matchPerson, normalize, searchPeople,
} from '@wongsorn-labs/atlas-lineage-shared';
export type { MatchReason, PersonMatch, SearchContext } from '@wongsorn-labs/atlas-lineage-shared';

/** The line shown under a result's nickname, or null when the nickname itself matched. */
export function describeMatch(reason: MatchReason, t: TFunction): string | null {
  switch (reason.kind) {
    case 'nickname':
      return null;
    case 'name':
      return reason.value;
    case 'birthPlace':
      return t('people.matchBirthPlace', { place: reason.value });
    case 'jobTitle':
      return reason.value;
    case 'contact':
      return `${t(`contactChannel.types.${reason.type}`)}: ${reason.value}`;
    case 'field':
      return `${reason.label}: ${reason.value}`;
    case 'group':
      return t('people.matchGroup', { group: reason.value });
  }
}

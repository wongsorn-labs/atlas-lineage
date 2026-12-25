import type { ContactChannel } from './contactChannels';
import type { PersonAttributes, LineSide } from './family';

export type RelationshipType = 'parent' | 'child' | 'sibling' | 'spouse' | 'partner';
export type Gender = 'male' | 'female' | 'unspecified';

export interface Person {
  id: number;
  treeId: number;
  name: string;
  nickname: string | null;
  attributes: PersonAttributes;
  jobTitle: string | null;
  contactChannels: ContactChannel[];
  photo: string | null;
  gender: Gender | null;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  birthTime: string | null;
  deathYear: number | null;
  deathMonth: number | null;
  deathDay: number | null;
  deathTime: string | null;
  birthLat: number | null;
  birthLng: number | null;
  birthPlace: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Relationship {
  id: number;
  treeId: number;
  personId: number;
  relatedPersonId: number;
  type: RelationshipType;
  side: LineSide | null;
  createdAt: string;
}

export type ContactChannelInput = Omit<ContactChannel, 'label'> & { label?: string | null };

export interface CreatePersonInput {
  treeId: number;
  name?: string | null;
  nickname: string;
  attributes?: PersonAttributes;
  jobTitle?: string | null;
  /** The whole list: a save replaces it. Null empties it. */
  contactChannels?: ContactChannelInput[] | null;
  photo?: string | null;
  gender?: Gender | null;
  birthYear?: number | null;
  birthMonth?: number | null;
  birthDay?: number | null;
  birthTime?: string | null;
  deathYear?: number | null;
  deathMonth?: number | null;
  deathDay?: number | null;
  deathTime?: string | null;
  birthLat?: number | null;
  birthLng?: number | null;
  birthPlace?: string | null;
  notes?: string | null;
}

export type UpdatePersonInput = Partial<Omit<CreatePersonInput, 'treeId'>>;

export interface CreateRelationshipInput {
  treeId: number;
  personId: number;
  relatedPersonId: number;
  type: RelationshipType;
  side?: LineSide | null;
}

export type TreeRole = 'owner' | 'editor' | 'viewer';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  defaultCountry: string | null;
  primaryTreeId: number | null;
  createdAt: string;
}

/** `contacts` is a user's private space for people who belong to no Family. */
export type TreeKind = 'family' | 'contacts';

export interface UpdateProfileSettingsInput {
  defaultCountry?: string | null;
  primaryTreeId?: number | null;
}

export interface FamilyTree {
  id: number;
  name: string;
  description: string | null;
  ownerId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyTreeMembership extends FamilyTree {
  role: TreeRole;
}

export interface TreeMember {
  id: number;
  treeId: number;
  userId: string;
  role: TreeRole;
  createdAt: string;
}

/** A tree member with the profile details the members panel shows. */
export interface TreeMemberDetail extends TreeMember {
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  /** True for the tree's creator (`family_trees.owner_id`), whose role cannot be changed. */
  isCreator: boolean;
}

/** An invitation to an email address that has not signed in yet. */
export interface TreeInvitation {
  id: number;
  treeId: number;
  email: string;
  role: TreeRole;
  invitedBy: string | null;
  createdAt: string;
}

export interface TreeMembersOverview {
  members: TreeMemberDetail[];
  invitations: TreeInvitation[];
}

export interface InviteTreeMemberInput {
  email: string;
  role: TreeRole;
}

/**
 * `added`: the email already belonged to an account, which is now a member.
 * `invited`: no account yet; the invitation waits for their first sign-in.
 * `emailSent` says whether an invitation email went out.
 */
export type InviteTreeMemberResult =
  | { status: 'added'; member: TreeMemberDetail }
  | { status: 'invited'; invitation: TreeInvitation; emailSent: boolean };

export interface UpdateTreeMemberInput {
  role: TreeRole;
}

export interface CreateTreeInput {
  name: string;
  description?: string | null;
}

export type UpdateTreeInput = Partial<CreateTreeInput>;

export interface AddTreeMemberInput {
  userId: string;
  role: TreeRole;
}

export type PersonTreeLinkStatus = 'pending' | 'approved';

export interface PersonTreeLink {
  id: number;
  personId: number;
  treeId: number;
  status: PersonTreeLinkStatus;
  requestedBy: string;
  createdAt: string;
  decidedAt: string | null;
}

export interface RequestPersonLinkInput {
  personId: number;
  treeId: number;
}

/** A group on the signed-in user's own timeline, such as "coworkers". */
export interface KnowledgeGroup {
  id: number;
  name: string;
  sortOrder: number;
  /** The group this one is a subgroup of, such as a team within a workplace. Only one level deep. */
  parentId: number | null;
}

export interface CreateSubgroupInput {
  name: string;
  parentId: number;
  /** Periods of the parent group to move into the new subgroup. */
  periodIds?: number[];
}

export interface KnowledgePeriod {
  id: number;
  personId: number;
  groupId: number;
  groupName: string;
  /** Set when the period's group is a subgroup. */
  parentGroupId: number | null;
  parentGroupName: string | null;
  fromYear: number;
  /** null means the connection is still ongoing. */
  toYear: number | null;
  createdAt: string;
}

export interface CreatePeriodInput {
  personId: number;
  groupName: string;
  fromYear: number;
  toYear?: number | null;
}

/** Every field is sent: a missing `toYear` would be unclear between "keep" and "ongoing". */
export interface UpdatePeriodInput {
  groupName: string;
  fromYear: number;
  toYear: number | null;
}

/** Someone the user can put on their timeline: a person of any of their Families, or a contact. */
export interface TimelinePerson extends Person {
  /** The tree the user sees them through: their own, or the one they are linked into. */
  viaTreeId: number;
  /** That Family's name, or null for a contact. */
  familyName: string | null;
  isContact: boolean;
}

/** Where a contact moves to: a Family the user can edit, or a new one with this name. */
export type MoveToFamilyInput = { familyId: number } | { newFamilyName: string };

/** An app such as Claude asking to read the user's data: what to show them, or where to go when they already allowed it. */
export type OAuthConsentRequest =
  | { clientName: string; redirectHost: string; email: string | null }
  | { redirectUrl: string };

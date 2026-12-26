import {
  pgTable, serial, integer, doublePrecision, text, time, timestamp, pgEnum, index, uniqueIndex, AnyPgColumn
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const treeRoleEnum = pgEnum('tree_role', ['owner', 'editor', 'viewer']);
/** `contacts` is a user's private space for people who belong to no Family; it is never shown as a Family. */
export const treeKindEnum = pgEnum('tree_kind', ['family', 'contacts']);
export const genderEnum = pgEnum('gender', ['male', 'female', 'unspecified']);
export const personTreeLinkStatusEnum = pgEnum('person_tree_link_status', ['pending', 'approved']);
export const fieldValueTypeEnum = pgEnum('field_value_type', ['text', 'number', 'date', 'longtext']);
export const fieldVisibilityEnum = pgEnum('field_visibility', ['members', 'restricted']);

export const profiles = pgTable('profiles', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  defaultCountry: text('default_country'),
  primaryTreeId: integer('primary_tree_id').references((): AnyPgColumn => familyTrees.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow(),
});

export const familyTrees = pgTable('family_trees', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  kind: treeKindEnum('kind').notNull().default('family'),
  ownerId: text('owner_id').references(() => profiles.id, { onDelete: 'set null' }),
  deletedAt: timestamp('deleted_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  familyTreesContactsOwnerUidx: uniqueIndex('family_trees_contacts_owner_uidx')
    .on(table.ownerId).where(sql`${table.kind} = 'contacts'`),
}));

export const treeMembers = pgTable('tree_members', {
  id: serial('id').primaryKey(),
  treeId: integer('tree_id').notNull().references(() => familyTrees.id, { onDelete: 'cascade' }),
  userId: text('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  role: treeRoleEnum('role').notNull().default('viewer'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  treeMembersTreeUserUidx: uniqueIndex('tree_members_tree_user_uidx').on(table.treeId, table.userId),
}));

/**
 * An owner's invitation to an email address that has no profile yet. It is turned into a
 * tree_members row the first time someone with that (verified) email signs in.
 */
export const treeInvitations = pgTable('tree_invitations', {
  id: serial('id').primaryKey(),
  treeId: integer('tree_id').notNull().references(() => familyTrees.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  role: treeRoleEnum('role').notNull().default('viewer'),
  invitedBy: text('invited_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  treeInvitationsTreeEmailUidx: uniqueIndex('tree_invitations_tree_email_uidx').on(table.treeId, table.email),
}));

export const persons = pgTable('persons', {
  id: serial('id').primaryKey(),
  treeId: integer('tree_id').notNull().references(() => familyTrees.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  nickname: text('nickname'),
  attributes: text('attributes'),
  jobTitle: text('job_title'),
  contactChannels: text('contact_channels'),
  photo: text('photo'),
  gender: genderEnum('gender'),
  birthYear: integer('birth_year'),
  birthMonth: integer('birth_month'),
  birthDay: integer('birth_day'),
  birthTime: time('birth_time'),
  deathYear: integer('death_year'),
  deathMonth: integer('death_month'),
  deathDay: integer('death_day'),
  deathTime: time('death_time'),
  birthLat: doublePrecision('birth_lat'),
  birthLng: doublePrecision('birth_lng'),
  birthPlace: text('birth_place'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const relationships = pgTable('relationships', {
  id: serial('id').primaryKey(),
  treeId: integer('tree_id').notNull().references(() => familyTrees.id, { onDelete: 'cascade' }),
  personId: integer('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  relatedPersonId: integer('related_person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  side: text('side'),
  createdAt: timestamp('created_at').defaultNow(),
});

/** The groups of one user's timeline ("coworkers", "school friends"). */
export const knowledgeGroups = pgTable('knowledge_groups', {
  id: serial('id').primaryKey(),
  /** Null only for a group of a Family with no owner, left behind by migration 0015. */
  ownerId: text('owner_id').references(() => profiles.id, { onDelete: 'cascade' }),
  /** Unused since 0015, when groups moved from Families to users. A later release drops it. */
  treeId: integer('tree_id').references(() => familyTrees.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  /** Lower-cased, whitespace-collapsed name: two groups never differ only by case or spacing. */
  key: text('key').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  /** Set on a subgroup. A parent is never a subgroup itself (GroupsService checks); deleting it leaves its subgroups at the top. */
  parentId: integer('parent_id').references((): AnyPgColumn => knowledgeGroups.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  knowledgeGroupsTreeKeyUidx: uniqueIndex('knowledge_groups_tree_key_uidx').on(table.treeId, table.key),
  knowledgeGroupsOwnerKeyUidx: uniqueIndex('knowledge_groups_owner_key_uidx').on(table.ownerId, table.key),
}));

export const knowledgePeriods = pgTable('knowledge_periods', {
  id: serial('id').primaryKey(),
  /** Null only for a period of a Family with no owner, left behind by migration 0015. */
  ownerId: text('owner_id').references(() => profiles.id, { onDelete: 'cascade' }),
  /** Unused since 0015. A later release drops it. */
  treeId: integer('tree_id').references(() => familyTrees.id, { onDelete: 'set null' }),
  personId: integer('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  groupId: integer('group_id').notNull().references(() => knowledgeGroups.id, { onDelete: 'cascade' }),
  fromYear: integer('from_year').notNull(),
  toYear: integer('to_year'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  knowledgePeriodsOwnerIdx: index('knowledge_periods_owner_idx').on(table.ownerId),
}));

export const fieldDefinitions = pgTable('field_definitions', {
  id: serial('id').primaryKey(),
  treeId: integer('tree_id').notNull().references(() => familyTrees.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  label: text('label').notNull(),
  category: text('category').notNull().default('general'),
  valueType: fieldValueTypeEnum('value_type').notNull().default('text'),
  visibility: fieldVisibilityEnum('visibility').notNull().default('members'),
  createdBy: text('created_by').references(() => profiles.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  fieldDefinitionsTreeKeyUidx: uniqueIndex('field_definitions_tree_key_uidx').on(table.treeId, table.key),
}));

export const personTrees = pgTable('person_trees', {
  id: serial('id').primaryKey(),
  personId: integer('person_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
  treeId: integer('tree_id').notNull().references(() => familyTrees.id, { onDelete: 'cascade' }),
  status: personTreeLinkStatusEnum('status').notNull().default('pending'),
  requestedBy: text('requested_by').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow(),
  decidedAt: timestamp('decided_at'),
}, (table) => ({
  personTreesPersonTreeUidx: uniqueIndex('person_trees_person_tree_uidx').on(table.personId, table.treeId),
}));

/** A user's private calendar link: their calendar app reads birthdays from it with no sign-in. */
export const calendarFeeds = pgTable('calendar_feeds', {
  userId: text('user_id').primaryKey().references(() => profiles.id, { onDelete: 'cascade' }),
  /** SHA-256 of the link's secret, to find the feed by. */
  tokenHash: text('token_hash').notNull(),
  /** The secret itself, encrypted, so the user can see the link again. */
  token: text('token').notNull(),
  remindDaysBefore: integer('remind_days_before').notNull().default(3),
  language: text('language').notNull().default('en'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => ({
  calendarFeedsTokenHashUidx: uniqueIndex('calendar_feeds_token_hash_uidx').on(table.tokenHash),
}));

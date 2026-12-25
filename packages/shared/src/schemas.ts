import { z } from 'zod';

/** Client resizes to a square no larger than 150px; the server only checks type and size. */
export const PHOTO_MAX_CHARS = 200_000;
export const PHOTO_DATA_URL_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export const treeRoleSchema = z.enum(['owner', 'editor', 'viewer']);

export const createTreeSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().nullable(),
});

export const updateTreeSchema = createTreeSchema.partial();

export const addTreeMemberSchema = z.object({
  userId: z.string().uuid(),
  role: treeRoleSchema,
});

export const inviteTreeMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  role: treeRoleSchema,
});

export const updateTreeMemberSchema = z.object({
  role: treeRoleSchema,
});

/** Emails are compared case-insensitively; this is the stored form. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// ---- Knowledge periods: "I knew this person in this group during these years" ----

export const PERIOD_MIN_YEAR = 1800;
export const PERIOD_MAX_YEAR = 2600;

const periodYear = z.number().int().min(PERIOD_MIN_YEAR).max(PERIOD_MAX_YEAR);
const periodGroupName = z.string().trim().min(1, 'Group name is required').max(60);
const yearsInOrder = (d: { fromYear: number; toYear?: number | null }) => d.toYear == null || d.toYear >= d.fromYear;
const YEARS_IN_ORDER = { message: 'toYear must be on or after fromYear', path: ['toYear'] };

export const CreatePeriodSchema = z
  .object({
    personId: z.number().int().positive(),
    groupName: periodGroupName,
    fromYear: periodYear,
    toYear: periodYear.nullable().optional(),
  })
  .refine(yearsInOrder, YEARS_IN_ORDER);

/** `toYear` is required, null for ongoing, so leaving it out can never reopen a period by accident. */
export const UpdatePeriodSchema = z
  .object({ groupName: periodGroupName, fromYear: periodYear, toYear: periodYear.nullable() })
  .refine(yearsInOrder, YEARS_IN_ORDER);

export const ReorderGroupsSchema = z.object({
  groupIds: z
    .array(z.number().int().positive())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Group ids must be unique' }),
});

export const CreateSubgroupSchema = z.object({
  name: periodGroupName,
  parentId: z.number().int().positive(),
  periodIds: z.array(z.number().int().positive()).max(1000).default([]),
});

export const UpdateGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Group name is required').max(60).optional(),
    sortOrder: z.number().int().min(-10000).max(10000).optional(),
    /** null takes a subgroup out of its group. */
    parentId: z.number().int().positive().nullable().optional(),
  })
  .refine((d) => d.name !== undefined || d.sortOrder !== undefined || d.parentId !== undefined, { message: 'Nothing to update' });

export const MoveToFamilySchema = z.union([
  z.object({ familyId: z.number().int().positive() }).strict(),
  z.object({ newFamilyName: z.string().trim().min(1).max(100) }).strict(),
]);

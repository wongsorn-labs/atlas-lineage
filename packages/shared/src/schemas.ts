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

export const CreatePeriodSchema = z
  .object({
    personId: z.number().int().positive(),
    groupName: z.string().trim().min(1, 'Group name is required').max(60),
    fromYear: z.number().int().min(PERIOD_MIN_YEAR).max(PERIOD_MAX_YEAR),
    toYear: z.number().int().min(PERIOD_MIN_YEAR).max(PERIOD_MAX_YEAR).nullable().optional(),
  })
  .refine((d) => d.toYear == null || d.toYear >= d.fromYear, {
    message: 'toYear must be on or after fromYear',
    path: ['toYear'],
  });

export const ReorderGroupsSchema = z.object({
  groupIds: z
    .array(z.number().int().positive())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Group ids must be unique' }),
});

export const UpdateGroupSchema = z
  .object({
    name: z.string().trim().min(1, 'Group name is required').max(60).optional(),
    sortOrder: z.number().int().min(-10000).max(10000).optional(),
  })
  .refine((d) => d.name !== undefined || d.sortOrder !== undefined, { message: 'Nothing to update' });

export const MoveToFamilySchema = z.union([
  z.object({ familyId: z.number().int().positive() }).strict(),
  z.object({ newFamilyName: z.string().trim().min(1).max(100) }).strict(),
]);

## Why

A family group is only useful if the family can get into it. Today an owner can add someone only by typing their raw Supabase user id, which nobody knows, and there is no way to see who is in a group, change their role or take them out again.

## What Changes

- **Invite by email.** An owner enters an email and a role. If an account already has that email it joins at once. Otherwise the API keeps a `tree_invitations` row and asks Supabase Auth to email a sign-in link (best-effort). The first time someone signs in with that email, verified, every invitation for it becomes a membership, before the personal tree is created, so they land in the family's group.
- **Members panel.** A "Members" button beside the group switcher in the user menu lists every member with email, name and role. Owners also see invitations still waiting, change roles, remove members (through `ConfirmDialog`) and cancel invitations. Viewers and editors see the list read-only.
- **Guard rails.** The group's creator (`family_trees.owner_id`) keeps the owner role and cannot be removed, also through the old `POST /members`, and owners cannot change or remove their own membership. `POST /members` now validates its body.
- The old "Invite member" dialog that asked for a user id is removed.

## Impact

- DB: migration `0014_tree_invitations` (new table, RLS on), new query functions in `queries/trees.ts`.
- API: `GET /trees/:treeId/members`, `POST /trees/:treeId/invitations`, `DELETE /trees/:treeId/invitations/:id`, `PATCH` and `DELETE /trees/:treeId/members/:userId`; `InvitationMailerService`; `AuthService` claims invitations on password and OAuth sign-in.
- Web: `MembersDialog.tsx` replaces `InviteMemberDialog.tsx`; `ApiError` carries the HTTP status; new strings in both locales.
- Ops: the invite email uses Supabase's built-in mailer, which is heavily rate-limited until custom SMTP is configured. When it does not send, the panel says so and the invitation still works on sign-in.

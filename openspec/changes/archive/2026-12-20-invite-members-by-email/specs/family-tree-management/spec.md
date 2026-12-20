## ADDED Requirements

### Requirement: Invite Tree Member By Email
The system SHALL let a tree `owner` invite someone by email with a role, adding an existing account at once and otherwise keeping an invitation that becomes a membership on that email's first verified sign-in.

#### Scenario: Inviting an email that already has an account
- **WHEN** an owner POSTs `/api/trees/:treeId/invitations` with an `email` and `role`, and a profile exists with that email (compared case-insensitively)
- **THEN** the system creates a `tree_members` row for that profile with the given role and returns `{ status: 'added', member }`

#### Scenario: Inviting an email with no account
- **WHEN** an owner POSTs `/api/trees/:treeId/invitations` for an email that no profile has
- **THEN** the system stores a `tree_invitations` row with the lower-cased email and role (updating the role if that email was already invited to the tree), asks Supabase Auth to send an invitation email, and returns `{ status: 'invited', invitation, emailSent }`, where `emailSent` is false if the email could not be sent

#### Scenario: Inviting someone who is already a member
- **WHEN** an owner invites an email whose profile is already a member of the tree
- **THEN** the system responds 409 Conflict and changes nothing

#### Scenario: Invitation claimed on first sign-in
- **WHEN** a user signs in (password or OAuth) and the auth provider reports their email as verified
- **THEN** before the personal-tree check, every invitation for that email becomes a `tree_members` row with the invited role (an existing membership keeps its role), the invitations are deleted, and the first claimed tree becomes the user's primary tree if they have none

#### Scenario: Unverified email does not claim invitations
- **WHEN** a user signs in with an email the auth provider has not verified
- **THEN** no invitation is claimed

#### Scenario: Only owners invite
- **WHEN** a member who is not an owner POSTs `/api/trees/:treeId/invitations` or DELETEs `/api/trees/:treeId/invitations/:id`
- **THEN** the system responds 403 Forbidden

### Requirement: Manage Tree Members
The system SHALL list a tree's members to every member, and SHALL let owners change a member's role, remove a member and cancel an invitation, while protecting the tree's creator and the caller's own membership.

#### Scenario: Listing members
- **WHEN** a member GETs `/api/trees/:treeId/members`
- **THEN** the system returns `{ members, invitations }`, where each member has `userId`, `role`, `email`, `displayName`, `avatarUrl` and `isCreator`, and `invitations` lists pending invitations for owners and is empty for editors and viewers

#### Scenario: Changing a role or removing a member
- **WHEN** an owner PATCHes `/api/trees/:treeId/members/:userId` with a `role`, or DELETEs `/api/trees/:treeId/members/:userId`, for another member who is not the tree's creator
- **THEN** the system updates that membership's role, or deletes it and clears the tree as that user's primary tree

#### Scenario: The creator and the caller are protected
- **WHEN** an owner tries to change the role of, or remove, the tree's creator (`family_trees.owner_id`) or themselves, including through `POST /api/trees/:treeId/members`
- **THEN** the system responds 403 Forbidden and changes nothing

#### Scenario: Members panel
- **WHEN** a member opens "Members" from the user menu
- **THEN** the web app lists the members; an owner also sees an email invite form, a role picker and remove button on every member except the creator and themselves, and the invitations waiting to be used, each with a cancel button

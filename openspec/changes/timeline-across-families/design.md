## Before and after

```mermaid
flowchart LR
  subgraph Before
    F1[Family A] --> P1[People] & G1[Groups and periods]
    F2[Family B] --> P2[People] & G2[Groups and periods]
    G1 --> P1
    G2 --> P2
  end
```

```mermaid
flowchart LR
  subgraph After
    U[User] --> T[One timeline: groups and periods]
    U --> C[Contacts space] --> PC[Coworkers with no Family]
    FA[Family A] --> PA[People]
    FB[Family B] --> PB[People]
    T -. refers to .-> PA & PB & PC
  end
```

## Decisions

**The contacts space is a `family_trees` row with `kind = 'contacts'`.** `persons.tree_id` stays NOT NULL, so encryption, role checks and custom fields keep working unchanged. The user never sees it as a Family. The alternative, a nullable `persons.tree_id` with an owner column, would need a second access path in every person query. A partial unique index on `owner_id WHERE kind = 'contacts'` allows one per user.

Every query that means "Families" must filter on `kind = 'family'`: the tree list, trash, primary tree, and the check for "has no Family yet" on first sign-in. Missing the last one would leave new users without a personal Family.

**Groups and periods are owned by a user.** "How I know someone" is one person's point of view, and a timeline over several Families cannot be shared with one Family's members without showing them people from another.

**Access is checked on read, not only on write.** A period is returned only while its person is visible to the user. If the user leaves a Family or it is in the trash, the period is hidden and comes back with the access. Deleting the person deletes it.

**A viewer of a Family may put its people on their own timeline.** It writes nothing to that Family.

## Migration

Migrations are applied by hand before the deploy, so the old version must keep working on the new schema.

1. Add `kind` (default `family`) and nullable `owner_id` columns; make `tree_id` on groups and periods nullable, and stop a purged Family from taking them along (`ON DELETE SET NULL`), since a group can now hold people of several Families.
2. Set `owner_id` on periods to the Family's `owner_id`, or its earliest `owner` member when that is null. Rows with neither stay as they are and are not shown.
3. For each owner and group name keep the group with the lowest id, move the periods of the others to it, and delete those others once empty. `(owner_id, key)` is unique from the start.
4. After the deploy, run the same file (`0015_timeline_across_families.sql`) again for rows the old version wrote in between. Every statement in it can run twice.
5. A later release drops `tree_id`.

Between the migration and the deploy, the old version shows a merged group only in the Family whose group was kept. The gap is the length of a deploy.

**Moving a person keeps every value.** Their custom fields go to the destination's field with the same key, or the same label and category; when none fits, or it would show a restricted value to viewers, a new field is defined.

## Risks

- **Other members lose sight of a Family's timeline.** It goes to the Family's owner. Before applying to production, count the Families with more than one member that have periods, and show the user the result.
- **The same person recorded in two Families appears twice in the picker.** The Family name beside each one tells them apart. Merging duplicates is out of scope.

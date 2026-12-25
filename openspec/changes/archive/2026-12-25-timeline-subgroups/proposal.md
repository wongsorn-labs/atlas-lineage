# Timeline subgroups

## Why
A workplace or school often has smaller circles inside it, such as a team. Timeline groups were one flat list, so a team could only be a separate group that no longer counted as the workplace.

## What Changes
- A timeline group can hold subgroups, one level deep (`knowledge_groups.parent_id`, migration 0017).
- The group's menu on the timeline creates a subgroup, with people picked from the group, and moves existing groups in and out.
- Someone in a subgroup counts as in its group for search, the people filter and the MCP tools.

## Impact
- Capabilities: timeline.
- Group names stay unique per user, so two workplaces cannot both have a subgroup called "Backend".
- Migration 0017 must be applied to production before the release. The version before it ignores the column.

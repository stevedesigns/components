---
name: update-tool
description: Bring this workspace up to date with the latest design tool. Use when asked to update, upgrade, sync or pull the tool, or when a command, MCP tool or feature someone mentions is not here.
---

# Update the tool

The tool lives at `https://github.com/suffix-labs/components`. A designer's workspace is usually a fork of it with their own designs.

1. **Commit the designer's work first.** Stop if there are changes you do not recognise.
2. **Merge the latest.** `git fetch https://github.com/suffix-labs/components.git main && git merge FETCH_HEAD`. In a conflict, keep the designer's own designs, kits and previews, and take the tool's side for `packages/` and `scripts/`.
3. **Install.** `pnpm install`.
4. **Reconnect the MCP server.** A running one keeps the old tools until it restarts.
5. **Check the designs.** `pnpm ds check <source>` for each one, then follow `.agents/skills/find-missing-states/SKILL.md`. New versions often find problems the old one could not.
6. **Read what changed.** `git log --oneline ORIG_HEAD..HEAD`.

Tell the designer what is new for them and what it found in their designs. Do not push unless they asked.

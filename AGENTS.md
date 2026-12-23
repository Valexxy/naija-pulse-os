<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- BEGIN:project-change-guardrails -->

## MANDATORY CHANGE GUARDRAILS (user rule — do not violate)

1. **Checkpoint before editing**: before modifying ANY existing file, run `git status --short`; if dirty, commit first (`git add -A; git commit -m "checkpoint"`).
2. **Surgical edits only**: use targeted `edit_file` snippets. NEVER rewrite whole files or restructure code the user did not ask for. Only touch what was requested.
3. **Never deploy without explicit instruction**: no `vercel deploy` / `npx vercel` unless the user says so. Local-only changes by default.
4. **Verify after edits**: `npx tsc --noEmit` must pass. To undo: `git checkout -- .` (tracked) + review `git clean -n` before deleting untracked files.
5. **New packages only on explicit request**; commit after installing.

<!-- END:project-change-guardrails -->

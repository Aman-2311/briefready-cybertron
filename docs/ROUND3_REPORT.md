# Round 3 engineering report

## Task ID

Round 3 — Phase 1A: Stable Project Identity and Backward-Compatible Persistence Foundation.

## Files modified

- `src/lib/workspaceStore.ts` — versioned record validation, migration, and identity-based storage operations.
- `src/app/workspace/page.tsx` — project identity and project-specific scope versions during analysis and reopening, plus a save-failure message.
- `src/lib/__tests__/engine.test.ts` — persistence regression coverage and updated history expectations.
- `docs/ROUND3_PROGRESS.md` and `docs/ROUND3_REPORT.md` — task status and reviewer handoff.

## Implementation decisions

- Store v2 records under the existing saved-briefs key. Generate a UUID on creation and update by ID. Identical request text can belong to separate projects.
- Preserve legacy IDs and validated analysis on read. Initialize missing editor fields, retain unrecognized rows during create/update, and avoid assigning shared legacy snapshots to a project. An unreadable collection blocks create/update instead of being overwritten.
- Keep the original analysis and current result separately. The current result contains audit items, reply evidence, brief, and questions. Completion flags are indexed against its deliverables. Exclusions, notes, selected answers, and scope versions are stored on the project record.
- Preserve global legacy scope history in storage. The workspace now shows the active project's scope versions.
- Create and update operations propagate validation and storage failures. Analysis remains visible if a save fails.

## Actual verification results

The following checks ran after implementation using Windows `npm.cmd` and `npx.cmd` launchers because PowerShell blocked the script shims.

- `npm test` — passed, 37 tests across 6 files. Vite emitted a warning about future native config-loader compatibility.
- `npm run lint` — passed.
- `npx tsc --noEmit` — passed.
- `npm run build` — passed, including production compilation and static page generation.
- `git diff --check` — passed before these documentation changes.

Tests cover identical request text, ID-preserving updates, a complete record round-trip, legacy migration, invalid storage, write failures, and project-version isolation. These are automated storage-level checks, not a complete browser workflow test.

## Remaining bugs and limitations

- Manual edits, applied client replies, and question changes are still separate React state and are not saved through the new project update API. They can disappear on reopen.
- Reanalysis replaces the current result and selected answers. Reconciliation of previous replies and manual overrides remains for Phase 1B.
- The separate settings backup/import model is not integrated with the new record.
- The remaining reported issues involving missing classification, exclusions in exports, PDF currency, repeated answered questions, evidence attribution, and stale import errors have not been addressed by this phase.
- Completion flags use array positions, so a later integration must handle reordering and duplicate deliverable text carefully. Legacy global versions remain unassigned and are no longer shown as an active project's versions.
- Project history no longer has the former 25-entry cap. Storage quota errors can therefore occur. The create/update APIs report them, while existing deletion and legacy global-version helpers still use their previous error behavior.

## Outstanding verification

- Exercise create, reopen, reanalyze, switch projects, and storage failure in a browser with existing legacy localStorage data.
- After Phase 1B integration, test an end-to-end analyze, edit, reply, reopen, share, and export workflow, including migration and backups.
- Review legacy global-version access and the settings import/export compatibility before treating migration as complete for all workflows.

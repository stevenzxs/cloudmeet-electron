# CloudMeet MSI Help Skill Design

## Intent

Create a reusable repository skill at `skills/cloudmeet-msi-help/SKILL.md` to guide CloudMeet MSI release handoff. It prevents accidental deployment by keeping build/release and server upgrade as separate user-controlled phases.

## Goals

- Check only whether values in `deployment.env` are present; list missing keys without performing release actions if any are blank.
- If all values are present, display the configured values to the user, then proceed without requesting another confirmation.
- Trigger the existing `build-msi.yml` workflow on `main` using the `github-actions` tools and wait for its terminal result.
- Once build/release completes, tell the user to use `ssh-mcp-server` to upload and run the upgrade deployment script.

## Non-goals and anti-goals

- Do not change or normalize `deployment.env`.
- Do not edit application code, workflow files, server files, or deployment scripts.
- Do not connect to a server, upload files, or run an upgrade script.
- Do not imply release success when the workflow failed, is still running, or could not be checked.

## Constraints

- Skill name: `cloudmeet-msi-help`.
- Skill location: `skills/cloudmeet-msi-help/SKILL.md`.
- Dispatch target: repository `stevenzxs/jitsi-meet-electron`, workflow `build-msi.yml`, ref `main`.
- Deployment handoff is guidance only; the user initiates the SSH work separately.
- Do not print secret values. The current `deployment.env` has only `SITE_DOMAIN`, `SITE_SCHEME`, and `SITE_PORT`, all non-secret configuration; future secret-like keys must be masked.

## Approaches

1. **Repository skill (selected):** Add the skill under `skills/` as requested, making the release and post-release handoff reusable in this project. No tool scripts or automation are added.
2. **One-time release checklist:** Would not be discoverable/reusable as an agent skill, so it does not meet the request.

## Workflow contract

1. Read `deployment.env`; ignore blank lines and comments. Treat a missing `=` or an empty/whitespace-only value as missing. If any are missing, report key names and stop.
2. If complete, show key/value pairs, masking values whose keys appear secret-like (for example `TOKEN`, `PASSWORD`, `SECRET`, `KEY`, or `CREDENTIAL`). Do not modify the file.
3. Call GitHub Actions `list_workflows` if needed to resolve the workflow, then `trigger_workflow` with `build-msi.yml` and `main`.
4. Track the returned run using GitHub Actions run-status tools until it is completed, or report that monitoring is unavailable. Do not repeatedly trigger a new run as a retry.
5. On success, tell the user to use `ssh-mcp-server` to upload the upgrade deployment script and execute it. Stop; do not invoke SSH tools.
6. On failure/cancellation, report the failed outcome and run URL; do not offer deployment as if release succeeded.

## Open for implementation

The implementer should author a concise skill with trigger description, ordered workflow, stopping conditions, exact GitHub Actions tool calls, result-report format, and explicit prohibition on SSH execution. Since the scope is a single skill document, test it with a checklist review of these contract cases rather than adding a runtime test harness.

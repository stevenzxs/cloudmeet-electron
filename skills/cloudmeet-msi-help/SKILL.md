---
name: cloudmeet-msi-help
description: Use when the user asks to build, release, publish, or check the CloudMeet Windows MSI client, including changing its default entry URL (deployment.env) before rebuilding and publishing.
---

# CloudMeet Windows MSI Build and Release

Follow these steps in order for build/release requests. This skill may update the client default entry when explicitly requested, and may trigger and monitor the GitHub Actions build/release, but it never connects to a server or deploys anything. For read-only status checks or diagnostic questions (for example, “为何没有触发 github action”), inspect workflows and runs read-only and do not dispatch a new run unless the user asks to build or release.

## Scope

- Repository: `stevenzxs/cloudmeet-electron` (formerly `jitsi-meet-electron`; local directory `cloudmeet-electron`). Always use `cloudmeet-electron` in GitHub Actions MCP calls.
- Workflow: `.github/workflows/build-msi.yml` (`allocate` → `build` → `publish`).
- Trigger: `workflow_dispatch` only — the workflow has no `push` trigger and no dispatch inputs. Pushing to `main` (including the bot's version-ledger commit) never starts a run automatically; dispatch it explicitly once per build/release request.
- Build source: `build` checks out the `allocate` commit on `origin/main`, not local `HEAD`. Any entry change in `deployment.env` must be committed and pushed to `origin/main` before dispatching.
- Release assets: `CloudMeet-<version>-x64.msi` and `SHA256SUMS` attached to GitHub Release `v<version>`.
- Version allocation: `allocate` increments the patch of `deploy/version-ledger.json` (for example `1.0.14` → `1.0.15`), commits and pushes the ledger to `main`. After a run, local `main` is behind by that ledger commit; this alone does not block a later release.
- The MSI is an unsigned Windows x64 desktop installer. Publishing a release never deploys to a server, and there is no `ssh-mcp-server` upgrade script for this client.

## 1. Check release configuration (`deployment.env`)

1. Run `git fetch origin main`, then read `deployment.env` in the repository root. Ignore blank lines and comments; every non-comment line must have `KEY=VALUE` with a non-empty value. `SITE_DOMAIN` must be a DNS hostname or IPv4 address without scheme, port, or path. If the file is missing or any setting is incomplete or invalid, tell the user which file or setting names need attention, then stop. Do not trigger a workflow.
2. Show the configured name/value pairs to the user before proceeding. Mask values for keys whose names contain `TOKEN`, `PASSWORD`, `SECRET`, `KEY`, or `CREDENTIAL` (case-insensitive). Do not expose secret values in commentary, logs, or summaries.
3. **If the requested entry already matches `deployment.env` (or no entry change was requested):** do not edit `deployment.env` and do not ask for a second confirmation. Verify `deployment.env` has no uncommitted changes and matches `origin/main` (`git status --porcelain -- deployment.env` is empty and `git diff origin/main -- deployment.env` is empty). If `deployment.env` has unpushed or uncommitted differences, stop and report them. Local `main` being behind `origin/main` on other commits (such as the bot's `deploy/version-ledger.json` commit) does not block dispatch as long as `deployment.env` matches `origin/main`; mention that `git pull --ff-only` can sync local `main` later.
4. **If the user explicitly asked to change the entry to a different URL (for example, “入口改成 https://meet.stevenzxs.cn 重新构建并发布”):**
   - Before editing, check `git status -sb`: local `main` must not be behind `origin/main`, and `deployment.env` must have no pre-existing uncommitted edits. If behind or dirty, stop and ask the user to fast-forward (`git pull --ff-only`) or resolve local edits first.
   - Parse the requested URL into `SITE_SCHEME`, `SITE_DOMAIN`, and `SITE_PORT` (default `443` for `https`, `80` for `http`). Update only those keys in `deployment.env` (and any comment line that directly contradicts the new scheme/host); preserve unrelated settings.
   - Run `npm test` and verify the resolved configuration:
     `node -e "console.log(require('./src/deployment-config').loadDeploymentConfig({ file: './deployment.env', env: {} }))"`
     Confirm `origin` equals the requested origin and `desktopUrl` equals `<origin>/cm/desktop`. Stop if tests or resolution fail.
   - Show the exact `deployment.env` diff and resolved URLs, then ask for explicit confirmation to commit and push `deployment.env` to `main`.
   - After approval, stage **only** `deployment.env` (never `git add .`; tests may leave untracked `cloudmeet-uninstall-*/` directories), commit with a scoped conventional message, and push to `origin/main`. Fetch and verify `deployment.env` matches `origin/main` before dispatching. If approval is withheld or the push fails, stop without dispatching.

## 2. Trigger and monitor the workflow

Use GitHub Actions MCP tools only for workflow operations:

1. Call `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "cloudmeet-electron" })` to verify `build-msi.yml` is active if availability is not already known. Note its numeric `id` when returned.
2. Call `tools["github-actions"].list_runs({ owner: "stevenzxs", repo: "cloudmeet-electron", workflow_id, per_page: 5 })` (omit `workflow_id` if unknown) and record the latest existing run ID as the baseline.
3. Call `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "cloudmeet-electron", workflow_id: "build-msi.yml", ref: "main" })` exactly once for this request.
4. `trigger_workflow` does not return a run ID, and GitHub may take a few seconds to index the run. Poll `list_runs` until a `workflow_dispatch` run on `main` with an ID newer than the baseline appears. Record that exact `run_id` and URL. Dispatch acceptance alone does not mean the build or release succeeded.
5. Track that exact run with `tools["github-actions"].get_run({ owner: "stevenzxs", repo: "cloudmeet-electron", run_id })` every 45–75 seconds (for example, `sleep 60` in `shell` between checks) until `status` is `completed`. Use `gh run view <run_id> --repo stevenzxs/cloudmeet-electron --json jobs` when job-level detail is needed. The `publish` job must also succeed; `allocate` or `build` success alone is not release success. Never trigger another run as an automatic retry. If run status cannot be retrieved, report that monitoring is blocked and stop.

## 3. Report the terminal result and stop

- **Success:** Determine the allocated `<version>` from `origin/main`'s `deploy/version-ledger.json` (`lastVersion` after `git fetch origin main`) or `gh release list --repo stevenzxs/cloudmeet-electron --limit 3`; never guess. Verify the published GitHub Release read-only (`gh release view v<version> --repo stevenzxs/cloudmeet-electron --json tagName,isDraft,url,assets`): confirm `isDraft` is `false` and both `CloudMeet-<version>-x64.msi` and `SHA256SUMS` are attached. State that the MSI build and GitHub Release completed, and report the allocated version, MSI asset name, Release URL, and Actions run URL. Include these client notes, then stop:
  - The MSI is unsigned; Windows may show an unknown publisher / SmartScreen warning.
  - The updated `deployment.env` is the packaged default for fresh installs. At runtime it is overridden by `CLOUDMEET_ENV_FILE`, an existing `<userData>/deployment.env`, process `SITE_*` environment variables, or a server URL already saved in the user's client settings.
  - Local `main` can be fast-forwarded (`git pull --ff-only`) to pick up the bot's version-ledger commit.
  Do not give an `ssh-mcp-server` deployment handoff.
- **Failure or cancellation:** State the actual conclusion, the failed job and error details if known, and the run URL. Do not describe the release as successful or claim an asset exists unless verified.

## Hard boundaries

- Never modify `deployment.env` unless the user explicitly requests an entry/configuration change; never commit or push without showing the diff and receiving explicit user approval.
- Never trigger the workflow when `deployment.env` is missing, incomplete, or not yet pushed to `origin/main`.
- Never dispatch a run for a read-only status/diagnostic question, and never dispatch duplicate runs automatically, including when a previous attempt failed.
- Never call SSH tools, upload files, execute deployment scripts, or otherwise deploy; a desktop MSI release has no server deployment step.
- Never report success based only on workflow dispatch acceptance; wait for a `completed` + `success` run and verify the Release assets.

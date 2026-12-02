---
name: cloudmeet-msi-help
description: Use when the user requests a CloudMeet Windows MSI build and release followed by an upgrade-deployment handoff, or asks to run the CloudMeet MSI release workflow.
---

# CloudMeet MSI Build, Release, and Upgrade Handoff

Run the steps in order. This skill separates publishing the MSI from upgrading a server: it may trigger and monitor the GitHub Actions build/release, but it never connects to a server or runs deployment commands.

## 1. Check `deployment.env`

1. Read the repository's `deployment.env` without editing it.
2. Ignore blank lines and comments. A non-comment setting is incomplete if it has no `=` or its value is empty after trimming whitespace.
3. If the file is missing or any setting is incomplete, tell the user which file or setting names need attention, then stop. Do not trigger a workflow.
4. If all settings are present, show the configured name/value pairs to the user before proceeding. Mask values for keys whose names contain `TOKEN`, `PASSWORD`, `SECRET`, `KEY`, or `CREDENTIAL` (case-insensitive). Do not expose secret values in commentary, logs, or summaries. Do not ask for a second confirmation.

## 2. Trigger the build and release

Use the GitHub Actions MCP tools only:

1. Call `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "jitsi-meet-electron" })` to verify `build-msi.yml` is available if the workflow is not already known to be active.
2. Call `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "jitsi-meet-electron", workflow_id: "build-msi.yml", ref: "main" })` exactly once for this request.
3. Record the returned run URL/ID. A successful trigger response means only that GitHub accepted the request; it does not mean the build or release succeeded.
4. Track that exact run with `tools["github-actions"].get_run({ owner: "stevenzxs", repo: "jitsi-meet-electron", run_id })` and/or `list_runs` until it reaches a terminal state. Continue checking while it is queued or in progress. Never trigger another run as an automatic retry. If run status cannot be retrieved, report that monitoring is blocked and stop.

## 3. Report the terminal result and stop

- **Success:** State that the MSI build and GitHub Release completed, include the run URL and release URL if available. Then tell the user: “请使用 `ssh-mcp-server` 上传升级部署脚本，并执行该脚本完成升级部署。” Stop immediately afterward.
- **Failure or cancellation:** State the actual conclusion and include the run URL. Do not describe the release as successful, and do not give the success handoff as though deployment can proceed.

## Hard boundaries

- Never modify `deployment.env` or fill in missing values yourself.
- Never trigger the workflow when the environment file is missing or incomplete.
- Never dispatch duplicate runs automatically, including when a previous attempt failed.
- Never call SSH tools, upload files, execute scripts, or otherwise deploy. The SSH instruction is a user handoff only.
- Never report success based only on workflow dispatch acceptance; wait for the run's completed conclusion.

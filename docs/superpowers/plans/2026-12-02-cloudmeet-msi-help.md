# CloudMeet MSI Help Skill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add reusable `cloudmeet-msi-help` instructions for validated manual MSI release and user-led SSH upgrade handoff.

**Architecture:** A single repository skill document describes the checks, GitHub Actions calls, status monitoring, stop conditions, and SSH boundary. It adds no scripts and does not alter deployment configuration.

**Tech Stack:** Markdown skill document, GitHub Actions MCP, SSH MCP.

**Spec:** `docs/superpowers/specs/2026-12-02-cloudmeet-msi-help-design.md`

## Global Constraints

- Skill path is `skills/cloudmeet-msi-help/SKILL.md`.
- Inspect but never modify `deployment.env`.
- Dispatch `stevenzxs/jitsi-meet-electron` workflow `build-msi.yml` on `main` only when all env values are present.
- Do not call SSH tools; after successful release only instruct the user to use SSH to upload and run the upgrade script.
- Mask secret-like environment values in any displayed configuration.

## Review Focus

- Missing or whitespace-only env values: report missing keys and stop; test by checklist review.
- Complete env with secret-like names: show ordinary settings but mask secret values; test by checklist review.
- Dispatch accepted but run still active: continue status monitoring, not another trigger; test by checklist review.
- Workflow failure or cancellation: provide outcome and run URL, do not suggest deployment as successful; test by checklist review.
- Workflow success: prompt user to initiate SSH upload and script execution, with no SSH tool calls; test by checklist review.

---

### Task 1: Create the reusable release handoff skill

**Files:**
- Create: `skills/cloudmeet-msi-help/SKILL.md`

**Interfaces:**
- Consumes: design and workflow contract in `docs/superpowers/specs/2026-12-02-cloudmeet-msi-help-design.md`.
- Produces: skill named `cloudmeet-msi-help` with YAML frontmatter `name` and a `description` beginning `Use when...`.

- [ ] **Step 1: Write the skill document**

Include ordered steps for env completeness check and display, workflow lookup/dispatch, run monitoring, terminal outcome reporting, and successful-release SSH handoff. Make explicit that the skill never modifies env, never dispatches when required values are missing, never starts a duplicate run, and never uploads or executes deployment scripts over SSH.

- [ ] **Step 2: Review against contract scenarios**

Check the document against every Review Focus case and the design's non-goals. Expected: each case has a clear action and stop/continue rule; no instruction authorizes SSH execution.

- [ ] **Step 3: Validate repository diff**

Run: `git diff --check`
Expected: no whitespace errors; only the skill file is added for implementation (design and plan docs are planning artifacts).

# Manual MSI Release Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 手动运行 GitHub Actions，自动分配唯一 MSI 版本、构建 Windows MSI 并发布 GitHub Release。

**Architecture:** `deploy/` 提供无第三方依赖的台账版本分配与发布资产工具；workflow 先持久化版本，再构建和发布。项目现有 Forge/WiX 逻辑仍负责 MSI 内容和验包。

**Tech Stack:** GitHub Actions YAML、Node.js、PowerShell、Electron Forge、WiX v3、GitHub CLI。

**Spec:** `docs/superpowers/specs/2026-12-02-manual-msi-release-design.md`

## Global Constraints

- 仅 `workflow_dispatch` 触发。
- MSI 版本严格为数字 `major.minor.patch`，初始台账版本 `1.0.0`，首次分配 `1.0.1`。
- 分配后先提交台账；任何后续失败都不回收该版本。
- 不执行代码签名或部署。
- 单人运行，不添加 concurrency 控制。

## Review Focus

- 台账缺失、损坏、版本格式非法：工具必须失败，不得静默重置版本。
- 版本递增溢出/非法数值：拒绝写入不合法 MSI 版本。
- MSI 构建失败：Release 不得创建，但已分配版本仍保留在台账。
- Release 上传失败：工作流必须失败并保留诊断输出；不能报告发布成功。
- Release 资产必须与构建版本匹配，并包含可验证的 SHA-256 校验文件。

---

### Task 1: 台账版本分配工具

**Files:**
- Create: `deploy/version-ledger.json`，初始版本 `1.0.0`
- Create: `deploy/version-ledger.cjs`，提供 `nextVersion(version)`、`allocate({ ledgerPath, runId, now })`
- Create: `deploy/version-ledger.test.cjs`

**Interfaces:**
- `nextVersion(version: string): string` 校验纯数字三段版本并递增 patch。
- `allocate({ ledgerPath: string, runId: string, now: string }): Promise<{ version: string; ledger: object }>`：更新台账并返回分配结果。
- 无额外 npm 依赖；可通过 CLI 传入台账路径、run id 与输出结果路径。

- [x] **Step 1: 编写版本递增和台账校验测试**：覆盖 `1.0.0 → 1.0.1`、patch 进位、非法版本、损坏/缺失台账拒绝、运行记录持久化。
- [x] **Step 2: 运行测试确认失败**：`node --test deploy/version-ledger.test.cjs`；预期因分配器模块缺失而失败。
- [x] **Step 3: 实现分配器与 CLI**：仅在校验成功后原子写入台账，CLI 输出分配版本和元数据。
- [x] **Step 4: 重跑测试确认通过**：`node --test deploy/version-ledger.test.cjs`。

### Task 2: 可复用发布资产工具

**Files:**
- Create: `deploy/release-assets.cjs`
- Create: `deploy/release-assets.test.cjs`

**Interfaces:**
- CLI 接收 MSI 路径与版本，验证文件存在且文件名/版本一致，生成同目录 `SHA256SUMS`。
- 哈希使用 Node.js 内置 `crypto`，不增加依赖。

- [x] **Step 1: 编写资产校验与 SHA-256 测试**：覆盖正确 MSI、文件缺失、版本不匹配、哈希内容格式。
- [x] **Step 2: 运行测试确认失败**：`node --test deploy/release-assets.test.cjs`。
- [x] **Step 3: 实现资产准备 CLI**：拒绝不匹配资产并生成确定格式的 SHA-256 清单。
- [x] **Step 4: 重跑测试确认通过**：`node --test deploy/release-assets.test.cjs`。

### Task 3: 手动构建并发布 workflow

**Files:**
- Delete: `.github/workflows/manual-test.yml`（此前误建且由本任务取代）
- Create: `.github/workflows/build-msi.yml`
- Modify: `package.json` scripts（仅当需要为 CI 提供可传入分配版本的正式 MSI 构建入口）
- Create: workflow 结构回归测试 `deploy/workflow.test.cjs`

**Interfaces:**
- Workflow 使用 Task 1 CLI 分配版本并提交台账，然后设置项目 MSI 构建所需版本。
- 构建在 Windows runner 执行 `npm ci` 与仓库统一 MSI 构建流程；从 `out/make/unified/x64/` 收集与分配版本相符的 MSI。
- Release tag 为 `v<major>.<minor>.<patch>`；上传 MSI 与 `SHA256SUMS`，使用 `GITHUB_TOKEN`。

- [x] **Step 1: 编写 workflow 结构测试**：断言仅 workflow_dispatch、包含分配→记账→Windows 构建→Release 顺序、使用分配版本、失败构建不创建 Release。
- [x] **Step 2: 运行测试确认失败**：`node --test deploy/workflow.test.cjs`。
- [x] **Step 3: 实现 workflow**：用 `contents: write` 完成台账提交和 Release 创建；配置 Windows runner/WiX v3；上传与版本匹配的 MSI 和哈希文件。
- [x] **Step 4: 删除错误工作流并运行结构测试**：确认 `manual-test.yml` 不存在且 workflow 测试通过。
- [x] **Step 5: 验证完整测试套件**：运行 `npm test` 及 `node --test deploy/*.test.cjs`；报告所有失败。

### Task 4: 最终检查

- [x] 执行 `git diff --check`，检查最终 diff 仅包含本方案范围内的文件。
- [x] 确认 `deployment.env` 用户已有修改仍保持未改动。

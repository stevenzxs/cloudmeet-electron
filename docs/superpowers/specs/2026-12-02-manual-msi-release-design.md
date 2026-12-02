# 手动 MSI 构建与 GitHub Release 设计

## 意图与目标

在 `.github/workflows/build-msi.yml` 提供仅手动触发的 MSI 构建和 GitHub Release 流程。版本由 `deploy/` 下的通用工具从仓库台账分配，产物以该版本发布。

## 非目标与约束

- 不响应 push 或 pull request。
- 不部署安装包，不签名 MSI。
- 版本使用 MSI 可接受的数字格式 `major.minor.patch`；当前基线为 `1.0.0`。
- 台账是分配状态的唯一来源；新版本在构建前写入并提交。构建或发布失败不回收版本。
- 用户确认由单人触发，不增加并发协调机制。
- 发布使用该版本对应的 GitHub Release，附带 MSI 及 SHA-256 校验文件。

## 方案比较

- GitHub Release tag 推导版本：无需台账，但失败/未创建 Release 的运行无法可靠记录已消耗版本。
- `deploy/` 台账递增（选定）：可在构建前持久记录分配，失败版本不复用；通过 Git 历史审计。

## 设计

- `deploy/version-ledger.json` 保存最近一次分配的版本及必要的运行记录。
- `deploy/` 中的可复用脚本负责校验和递增版本、更新台账，以及准备发布资产/校验和。
- 手动 workflow 先分配并提交新版本，再在 Windows runner 上以此版本构建 MSI，最后创建 Release 并上传 MSI 与 SHA-256 文件。
- 构建继续复用仓库现有 Electron Forge、WiX 和统一 MSI 构建逻辑。

## 留给实现的决定

具体脚本接口、台账字段、Release tag 格式及 Windows runner 的 WiX 安装方式在实施计划中固定，并由自动化测试验证。

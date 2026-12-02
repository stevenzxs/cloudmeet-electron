# Windows MSI 安装与升级

最终交付包由 Electron Forge `maker-wix` 原生生成；不再组装 OpenVPN 运行时或自定义 unified MSI。

## 用户行为

- 新装：使用系统默认 CloudMeet 安装目录。
- 同系列高版本安装包：通过 MSI 升级机制替换低版本，不要求手动卸载。
- 新旧版本替换、降级和卸载行为须以原生 maker 构建产物和 disposable Windows VM 验收为准。

固定产品系列 UpgradeCode 为 `CF24C64F-7B2E-43DE-92E9-581984AD2437`。发布更高版本时递增三段数字版本。

## 边界

安装程序不主动清理用户数据目录；用户设置和录制文件保留仍须在实际升级验收中确认。运行中的会议应先退出。客户端不再提供 VPN 功能，也不主动删除系统中其他 VPN 配置。

最终 MSI 语言为简体中文，Windows UAC 跟随系统语言；未签名包仍会显示未知发布者，中文化不等于代码签名。

## 构建与验证

构建：`node scripts/native-msi-build.cjs <version>`；校验：`node scripts/verify-native-msi.cjs <msi-path> <version>`。校验通过不替代 disposable Windows VM 的全新安装、升级及卸载验收。旧 unified MSI 升级验收完成前，不得发布。

发布验收还需覆盖：新装、高版本替换、文件占用、失败回滚、设置与录制文件保留，以及从旧 unified MSI 升级后的旧 MSI 所有 VPN 服务处置。编译和 MSI 数据库核验不能替代实际安装测试。

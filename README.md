# 云会议 Electron iframe 壳

桌面端设置面板提供个人信息、录制和视频设置；客户端不再包含 OpenVPN 或 Windows 系统 VPN 拨号功能。已有系统 VPN 配置不受影响。录制文件和客户端配置保存在用户数据目录。

Windows x64 安装包使用 Electron Forge 的原生 WiX MSI maker。运行 `npm run make:msi -- <version>` 构建版本化 MSI；发行工作流会检查 MSI 版本、架构、客户端载荷和快捷方式。旧 unified MSI 升级验证仍需在 disposable Windows VM 中完成；未完成前不得发布。

这是一个极简桌面程序：只提供一个可配置的 iframe URL，点击“加载”后在 Electron 窗口中显示该地址。

现在同时支持 `cloudmeet://join?room=123456789&subject=xxx` 桌面唤起协议：

- Web 分享页会优先尝试唤起桌面端；
- 桌面端收到协议后会弹出“加入会议”窗口；
- 用户填写昵称和密码后，桌面端加载 Web 会议页并加入会议。

## 使用

```bash
npm install
npm start
```

默认 URL 是桌面端工作台：

```text
https://192.168.199.203/cm/desktop
```

在输入框中改成实际 Web 项目根地址即可，例如：

```text
http://localhost:5173/cm/desktop
```

应用会把最近一次加载的 URL 保存在本机 `localStorage` 中。

首次运行桌面端时，应用会向系统注册 `cloudmeet://` 协议；如果换了安装路径或开发入口，重新启动一次桌面端即可刷新注册。

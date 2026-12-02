# Electron 顶层登录窗口设计

## 意图

修复 Electron 中登录接口返回 403 的问题。普通浏览器登录会建立 `CM_SESSION`，而 Electron 的站点页面当前在本地 `file://` 壳的 iframe 中，观察到没有该会话 Cookie。

## 方案

认证仍完全由 CloudMeet 网站处理。Electron 未认证时创建一个受限的独立 BrowserWindow，顶层加载配置站点的 `/cm/login?redirect=/desktop`。主窗口保留本地工具栏和壳层；登录成功后顶层登录页导航至配置站点的桌面目标，Electron 确认站点认证成功后关闭登录窗口，并通知主窗口加载桌面 iframe。

## 目标与非目标

- 目标：认证请求在站点顶层上下文执行，以正确建立并使用服务端 `CM_SESSION` 和 CSRF Cookie。
- 保留现有 Electron 壳、桌面握手和离线提示。
- 工作台登出或会话失效并跳转到 `/cm/login` 时，重新打开顶层登录窗口；重新认证成功后回到桌面工作台。
- 不在 Electron 端读取、伪造、复制或注入 Cookie/token；不修改服务端 Cookie 安全策略。
- 登录窗口导航仅允许配置站点 origin；外部链接交给系统浏览器或拒绝，不加载非受信站点。

## 约束与待实现细节

- 登录状态通过对配置站点 `/mapi/auth/me` 的成功验证确认，不依赖任意 renderer 消息或 URL 文本。
- 主工作台 iframe 导航到同源 `/cm/login` 表示会话已失效或已登出；由主进程启动顶层登录流程，不让 iframe 登录页承担认证。
- 复用部署地址配置；退出登录或会话过期时须重新打开顶层登录窗口。
- `BrowserWindow` 使用最小权限的 webPreferences，不启用 Node integration；只通过受控 IPC 通知主窗口加载工作台。

## 验收

未登录启动会打开顶层网站登录窗口；成功认证后主窗口加载 `/cm/desktop` 并按原握手初始化；工作台登出后回到顶层登录窗口；取消/关闭登录窗不误报已登录；非配置站点不能在登录窗中导航；既有会议及桌面功能回归测试通过。

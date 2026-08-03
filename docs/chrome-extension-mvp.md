# Dycast Chrome 扩展 MVP

这是 Dycast 的 Manifest V3 本地安装版本。扩展复用现有 protobuf 解码、签名、心跳、ACK 和重连逻辑，在抖音直播标签页中直连弹幕服务，并把界面放在 Chrome Popup 与 Side Panel 中。

## 当前范围

已包含：

- 从当前 `live.douyin.com` 页面自动识别房间号；
- 允许手工输入 8–12 位房间号；
- 检测浏览器中的抖音登录态；
- 读取直播间信息与初始 IM 参数；
- 在直播页面的 content runtime 中维持 WebSocket；
- Popup 状态/错误反馈；
- Side Panel 直播信息、连接时长、消息筛选与虚拟滚动；
- 最近 1,000 条消息的页面内有界缓存；
- 本地 ZIP 打包。

首版不包含：管理员密码页、弹幕转发、存档导入导出、protobuf 分析器和调试存档面板。原网页版本仍保留这些功能。

## 环境要求

- Chrome 116 或更高版本；
- 使用期间至少保留一个 `https://live.douyin.com/*` 标签页；
- 推荐先在该页面完成抖音登录；
- 首版按本地加载方式发布，不是 Chrome Web Store 商店包。

## 构建

```bash
npm install
npm run test:extension
npm run build:extension
```

构建输出位于 `dist-extension/`。构建脚本会检查 Manifest、入口、CSP、图标和 content runtime 是否完整。

生成 ZIP：

```bash
npm run package:extension
```

输出：`release/dycast-chrome-extension.zip`。

## 本地安装

1. 打开 `chrome://extensions/`。
2. 开启右上角“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择项目中的 `dist-extension/` 目录。
5. 将“Dycast 抖音弹幕助手”固定到工具栏。

ZIP 用于传输和留档；开发者模式安装时建议先解压再加载目录。

## 使用流程

1. 在 Chrome 中打开一个正在直播的抖音直播页。
2. 点击工具栏中的 Dycast 图标。
3. 确认 Popup 已识别房间号；也可以手工覆盖。
4. 点击“连接直播间”。
5. 等待四个阶段完成：直播间信息、签名 SDK、连接参数、WebSocket。
6. 点击“打开弹幕侧边栏”持续查看消息。
7. 使用期间不要关闭承载连接的抖音直播标签页。

Popup 关闭不会断开连接；连接由直播页中的 content runtime 持有。重新打开 Popup 或 Side Panel 时会请求状态快照和最近消息。

## 直连检测与错误码

| 阶段码 | 含义 | 常见处理 |
| --- | --- | --- |
| `live-http` | 无法读取/解析直播间 HTML | 确认房间号、网络和直播页是否正常 |
| `sdk-csp` | 本地 `mssdk.js` 未能生成签名 | 查看直播页扩展上下文控制台中的 CSP 错误 |
| `im-fetch` | 初始 protobuf 参数获取失败 | 先登录抖音后重试 |
| `ws-handshake` | WebSocket 未成功打开 | 检查抖音风控、Cookie 和网络环境 |
| `ws-no-message` | 已连接但 30 秒内无数据 | 换一个活跃直播间验证，或检查鉴权是否被拒绝 |

首版不会在直连失败后自动把 Cookie 发给 Nginx 或第三方代理。如果 WSS 因浏览器 Cookie/Origin 策略不可用，UI 会保留具体失败阶段，供后续决定是否增加代理模式。

## 权限与隐私

扩展只申请：

- `storage`：保存最近房间号和轻量会话快照；
- `cookies`：仅判断是否存在抖音登录态；
- `sidePanel`：打开 Chrome 侧边栏；
- `https://*.douyin.com/*`：在抖音直播页运行和读取对应域 Cookie 状态。

扩展不会把原始 Cookie：

- 写入 `chrome.storage`；
- 展示在 UI；
- 拼接进 WebSocket URL；
- 发送到项目自有或第三方服务器。

网络认证由当前抖音直播页的浏览器 Cookie 上下文完成。

## 手工验收清单

- [ ] 当前直播页房间号能自动预填，手工输入仍可覆盖。
- [ ] 未登录时显示提示，但不错误展示 Cookie 原值。
- [ ] 连接阶段依次更新，失败能定位到具体阶段。
- [ ] 连接成功后 Side Panel 收到弹幕，并能按聊天/礼物/点赞等类型筛选。
- [ ] 关闭并重开 Popup 后仍显示当前连接状态。
- [ ] Side Panel 后打开时能获得最近消息快照，并继续接收增量。
- [ ] 主动断开后停止接收；关闭直播页后 Side Panel 显示承载页已关闭。
- [ ] `chrome://extensions`、Popup、Side Panel 和直播页扩展上下文没有未处理异常。

## 开发命令

```bash
npm run test:extension     # 扩展纯逻辑测试
npm run build:extension    # 构建并检查可加载产物
npm run package:extension  # 构建并输出 ZIP
npm run build-only         # 验证原网页 Vite 构建
```

当前仓库原有全量 `npm run type-check` 可能同时报告既有业务代码中的类型问题；扩展构建使用 Vite 独立产物，仍应结合测试和真实 Chrome 验收。

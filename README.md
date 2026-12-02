# Cookie Pocket · Cookie 助手

Chrome / Edge Manifest V3 悬浮球扩展。点击网页上的悬浮球展开面板，输入网址，读取当前浏览器配置中已保存、与网址匹配的 Cookie，支持复制和导出。无需后端、构建或注册账号。

## 安装

1. Chrome 打开 `chrome://extensions`；Edge 打开 `edge://extensions`。
2. 开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择 **`extension/`** 文件夹（不是项目根目录）。
4. 在浏览器工具栏的扩展菜单中固定「Cookie Pocket」。

也可以先解压 `cookie-pocket-v1.1.0.zip`，再加载解压后包含 `manifest.json` 的文件夹。

从旧版升级：如果加载的是本项目的 `extension` 文件夹，在扩展管理页点击插件的「刷新」，然后**刷新正在使用的网页**。若之前加载的是解压目录，请用新版文件覆盖该目录再刷新。当前版本为 **1.1.0**。如果浏览器提示新增权限，请按提示启用扩展。

## 使用

在同一个浏览器配置中登录目标网站，首次点击浏览器工具栏的扩展图标，网页右侧会出现悬浮球。点击球展开面板，输入网址或选择「使用当前页面」，然后点击「读取 Cookie」。首次使用某个网站时允许浏览器的权限请求。

### 悬浮球操作

- **点击球：**展开 / 收起面板；也支持键盘 Tab 聚焦后按 Enter。
- **拖动球：**移动位置，松手后吸附到左右边缘；只保存位置，不保存 Cookie。
- **「−」或 Esc：**收起面板。再次打开时重新读取，旧结果不会留在隐藏面板里。
- **「×」：**隐藏当前页面的悬浮球，点击工具栏插件图标可以恢复。
- **「↗」：**改用独立窗口，保留来源网页地址。
- **再次访问 / 刷新：**已授权的网站自动显示悬浮球。未授权的新网站先点击工具栏图标；不会默认申请所有网站的权限。
- **受限页面：**浏览器设置页、扩展商店等不能注入悬浮球的页面，点击工具栏图标会改用独立窗口。

悬浮面板运行于独立的扩展 iframe，网页脚本不能读取其中的 Cookie 数据。网页只承载悬浮球和面板边框。

- 不带协议的网址默认使用 HTTPS；本地 HTTP 服务请明确填写 `http://`。
- 只读取已保存的 Cookie，不自动访问目标网页、跟随跳转或完成登录。「打开网站」会新建标签页，登录后回到插件重新读取。
- 按完整 URL 匹配协议、域名和路径。`https://example.com/` 不会包含仅适用于 `/account` 的 Cookie；填写对应路径即可。
- 结果包含 HttpOnly Cookie，默认隐藏完整值。搜索仅匹配名称、域名和路径。
- 「复制 Cookie 字符串」得到 `name=value; name2=value2`，可作为 HTTP `Cookie` 请求头的值，不含 `Cookie:` 前缀。
- JSON 导出是浏览器 Cookie 对象数组，保留 domain、path、secure、httpOnly、sameSite、expirationDate 等原始属性；第三方工具导入时可能需要格式转换。
- 搜索不影响复制和导出范围，始终导出本次全部结果。相同名称但不同路径的 Cookie 会保留。
- 读取成功不等于登录有效，也不保证导出后能在其他设备上复用登录态。

## 数据与权限

- `cookies`：读取浏览器 Cookie。
- `activeTab`：用户点击插件时，获取当前标签页的网址。
- `scripting`：在用户点击的网页及已授权网站中显示悬浮球。
- `storage`：仅保存悬浮球位置。
- `clipboardWrite`：支持悬浮 iframe 内的复制操作，包括 HTTP 网页中的兼容复制方式。
- 可选 HTTP / HTTPS 网站权限：只在用户点击读取时，申请目标主机及其所需父域的精确权限。例如 `app.example.com` 同时需要 `example.com` 的权限才能读取父域共享 Cookie。不会申请兄弟域名或通配符子域名；公共后缀列表（含 `co.uk`、`github.io` 等规则）用于限制父域范围。浏览器网站权限不按端口或路径隔离，Cookie 查询仍按输入 URL 进行。
- HTTPS 查询会同时申请同域 HTTP 权限，因为浏览器按 HTTP 地址检查非 Secure Cookie 的权限；缺少该权限会漏读。HTTP 查询只申请 HTTP 权限，结果不会包含 Secure Cookie。
- 「使用说明与网站权限」中可以查看和撤销持久网站授权。浏览器授予的 activeTab 临时权限随标签页导航或关闭而失效。
- 无后台采集、无分析服务、无网络上传、无持久化 Cookie 副本；窗口关闭后内存中的结果释放。剪贴板和用户主动导出的文件由用户管理。
- 不读取其他浏览器配置或其他人的会话。无痕窗口需用户在扩展设置中允许；通过 split 模式隔离普通和无痕进程，读取各自上下文的 Cookie。

## 功能范围

支持 Chrome / Edge 120 及以上版本的标准 Cookie API。仅查询**非分区 Cookie**，暂不支持第三方分区 Cookie、localStorage、IndexedDB、导入、修改或删除 Cookie，也不自动验证网站登录状态。对跨站 SameSite 等请求上下文的适用性，应由实际请求环境判断。

## 开发与验证

扩展本身不依赖 npm。修改 `extension/` 后，在扩展管理页点击刷新即可。

[测试报告](QA-REPORT.md)记录了 v1.1.0 在打包前完成的 34 项测试。测试使用临时浏览器配置和本地测试站点。本仓库包含扩展安装文件和测试报告。

`extension/vendor/` 包含随扩展打包的 tldts 7.5.5 公共后缀解析代码和许可证。

官方 API 参考：[Cookie API](https://developer.chrome.com/docs/extensions/reference/api/cookies)、[可选权限](https://developer.chrome.com/docs/extensions/reference/api/permissions)。

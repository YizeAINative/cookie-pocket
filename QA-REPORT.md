# Cookie Pocket 1.1.0 检查记录

日期：2026-11-25。检查方式：代码审查、真实 Chromium 扩展加载、本地 HTTP 测试站点、受控异步失败注入、网页悬浮 iframe 及无痕窗口。测试完全使用临时浏览器配置和测试 Cookie。

## 结果

`npm.cmd test`：**34 项通过，0 项失败**。包含 8 项核心逻辑测试、17 项按钮与浏览器场景测试、8 项悬浮球测试，以及 1 个完整集成流程（内部含多个断言）。安装包版本和 manifest 均更新为 1.1.0。

## 1.1.0 悬浮球验证

- 网页上自动显示 / 按需注入悬浮球；点击工具栏图标可切换显示。
- 拖动后吸附左右边缘，松手不误打开面板；刷新后恢复位置。
- 真实扩展 iframe 中读取 HttpOnly Cookie、复制及下载 JSON。
- 宿主网页无法访问 iframe 的 contentDocument，Cookie 值不出现在宿主 DOM 中。
- 收起、Esc 和隐藏均销毁 iframe；重新打开时没有旧 Cookie 结果。
- 360px 窄窗口及窗口缩小时，面板留在视口内且不遮住悬浮球。
- 限制 frame-src 的测试页面中，扩展面板可正常工作。
- 无法注入的浏览器页面改用独立窗口；面板拆成独立窗口时保留来源标签页地址。
- HTTP 父页面中的兼容复制路径正确处理成功和失败，临时文本框会清理。

界面截图：`test-results/floating-panel.png`。

## 保留的 1.0.1 修复与回归

| 问题 | 修复与验证 |
| --- | --- |
| 子域名漏掉父域共享 Cookie | 申请精确父域权限；真实 Cookie API 验证读取父域 Cookie，同时排除兄弟域名和不匹配路径。使用本地公共后缀列表限制范围。 |
| HTTPS 地址漏掉非 Secure Cookie | HTTPS 查询同时申请对应域名的 HTTP 权限；验证 HTTPS 能读取两类 Cookie，HTTP 不会读取 Secure Cookie。 |
| 打开网站丢失 `#` 后的页面路由 | 保留片段；通过真实新标签页验证完整登录链接。 |
| 无协议的主机端口加查询参数被误判 | 修复 `localhost:8080?next=1` 等网址的解析。 |
| 无名称 Cookie 被错误添加等号 | 按浏览器行为输出原值；与本地服务器实际收到的 Cookie 请求头比较。 |
| 未显式隔离无痕窗口 | 使用 split 模式；在浏览器真正的无痕窗口中验证只读取无痕 Cookie，普通窗口的数据不受影响。 |
| 改网址后仍等待旧读取，按钮无法立即重试 | 使旧请求失效并释放按钮；较晚返回的旧请求不能覆盖或解锁新请求。 |
| 较晚返回的复制提示覆盖新状态 | 只允许当前操作更新状态提示。 |
| 较晚返回的当前页面查询错误覆盖新状态 | 增加输入版本和查询序号校验。 |
| 连续权限刷新可能显示旧授权列表 | 仅应用最后一次刷新结果。 |
| 导出异常无用户提示 | 捕获异常、显示失败提示并清理临时下载元素。 |
| 弹窗高度不足时主要按钮不在可见范围 | 保留紧凑布局；检查 600px 面板中的主要操作，并增加悬浮面板的窄视口布局测试。 |

## 按钮与主要场景

- **使用当前页面：**填入真实活动网站 URL；受限页面给出提示；迟到的查询结果不会覆盖新输入。
- **读取 / 回车提交：**有效网址、无 Cookie、API 失败后重试、拒绝授权、快速改网址、HttpOnly、Secure、父域和路径匹配。
- **打开网站：**正确新建标签页并保留查询与片段；非法网址不创建标签页。
- **显示值 / 搜索：**切换显示与隐藏、大小写搜索、无匹配、搜索不检查隐藏的值；超长值不会导致横向溢出。
- **单条复制 / 复制全部：**输出正确的值或请求头字符串；重复名称保持顺序；无名称 Cookie 与浏览器网络行为一致；复制失败提示和延迟回调保护。
- **导出 JSON：**真实下载成功，文件内容含完整 Cookie 属性；搜索不会缩小导出范围；失败时给出提示。
- **说明 / 刷新授权 / 撤销授权：**展开可操作、权限刷新顺序、撤销失败恢复按钮、外部撤权立即清空结果。
- **文本处理：**Cookie 中的 HTML 按文本显示，不插入可执行元素；结果默认隐藏值。
- **分区 Cookie：**确认普通查询没有将第三方分区 Cookie 混入导出字符串。

## 验证边界

自动化使用 Chrome for Testing / Chromium 159，运行于 Windows。未逐一测试 Chrome、Edge 的所有发布版本和企业策略。

原生首次授权确认弹窗由测试预授权替代；按钮仍调用真实权限和 Cookie API。复制写入由测试拦截，未覆盖用户实际系统剪贴板。这两项系统交互仍应在目标浏览器安装后人工确认。故障和延迟通过受控注入复现，不代表浏览器 API 在正常环境中必然失败。

不支持分区 Cookie、localStorage 和自动登录状态验证属于已说明的功能范围，不计为本次缺陷。测试通过不代表任意网站、任意浏览器环境均无缺陷。

## 复现命令

```powershell
npm.cmd install
npx.cmd playwright install chromium
npm.cmd test
```

代码：`tests/core.test.js`、`tests/audit.test.mjs`、`tests/browser.mjs`、`tests/floating.test.mjs`。测试截图：`test-results/popup.png`、`test-results/floating-panel.png`。

依赖参考：[Chrome Cookie API](https://developer.chrome.com/docs/extensions/reference/api/cookies)、[无痕 split 模式](https://developer.chrome.com/docs/extensions/reference/manifest/incognito)、[tldts 公共后缀解析](https://github.com/remusao/tldts)。

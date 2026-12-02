import { parseTarget, permissionOrigins, cookieHeader, filterCookies, exportFilename } from './core.js';

const $ = id => document.getElementById(id);
const floating = new URLSearchParams(location.search).has('floating');
const sourceTab = new URLSearchParams(location.search).get('sourceTab');
if (floating) {
  document.body.classList.add('floating-mode');
  $('floating-controls').hidden = false;
}
let cookies = [];
let resultUrl = null;
let revision = 0;
let busy = false;
let statusVersion = 0;
let permissionsRevision = 0;
let tabRevision = 0;

function status(message, tone = '') {
  statusVersion++;
  $('status').textContent = message;
  $('status').dataset.tone = tone;
}

function clearResults() {
  revision++;
  setBusy(false);
  cookies = [];
  resultUrl = null;
  $('results').hidden = true;
  $('empty').hidden = false;
  $('cookie-list').replaceChildren();
  $('count').textContent = '0';
  $('scope').textContent = '';
  $('search').value = '';
  $('reveal').checked = false;
  $('empty-title').textContent = '从一个网址开始';
  $('empty-description').textContent = '按网站授权，一键查看与导出。Cookie 值默认隐藏。';
}

function setBusy(value) {
  busy = value;
  $('read').disabled = value;
  $('read').textContent = value ? '正在读取…' : '读取 Cookie →';
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

async function copyText(text, message) {
  status('正在复制…');
  const operationVersion = statusVersion;
  try {
    if (navigator.clipboard?.writeText) {
      try { await navigator.clipboard.writeText(text); }
      catch { copyWithSelection(text); }
    } else copyWithSelection(text);
    if (statusVersion === operationVersion) status(message);
  } catch {
    if (statusVersion === operationVersion) status('复制失败，请保持插件窗口打开后重试，或使用 JSON 导出。', 'error');
  }
}

function copyWithSelection(text) {
  // Extension clipboardWrite permission also supports HTTP ancestors and pages
  // that restrict the async Clipboard API on embedded frames.
  const previous = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.style.cssText = 'position:fixed;left:-9999px;top:0;';
  document.body.append(field);
  try {
    field.select();
    if (!document.execCommand('copy')) throw new Error('Copy failed');
  } finally {
    field.remove();
    previous?.focus({ preventScroll: true });
  }
}

function renderCookies() {
  const visible = filterCookies(cookies, $('search').value);
  $('count').textContent = $('search').value.trim() ? `${visible.length} / ${cookies.length}` : String(cookies.length);
  const fragment = document.createDocumentFragment();
  for (const cookie of visible) {
    const card = element('article', 'cookie-card', '');
    const top = element('div', 'cookie-top', '');
    top.append(element('span', 'cookie-name', cookie.name || '(空名称)'));
    const copy = element('button', 'text-button copy-one', '复制值');
    copy.type = 'button';
    copy.setAttribute('aria-label', `复制 ${cookie.name} 的值`);
    copy.addEventListener('click', () => copyText(cookie.value, '已复制此 Cookie 的完整值。'));
    top.append(copy);
    card.append(top, element('code', 'cookie-value', $('reveal').checked ? cookie.value || '(空值)' : '••••••••••••'));
    const expires = cookie.session || !cookie.expirationDate ? '会话结束时过期' : `到期 ${new Date(cookie.expirationDate * 1000).toLocaleString('zh-CN')}`;
    card.append(element('div', 'cookie-meta', `${cookie.domain} · ${cookie.path}`), element('div', 'cookie-meta', expires));
    const tags = element('div', 'cookie-tags', '');
    for (const tag of [cookie.httpOnly && 'HttpOnly', cookie.secure && 'Secure', cookie.hostOnly && 'HostOnly', `SameSite: ${cookie.sameSite}`].filter(Boolean)) {
      tags.append(element('span', 'tag', tag));
    }
    card.append(tags);
    fragment.append(card);
  }
  if (!visible.length) fragment.append(element('p', 'hint', '没有匹配的 Cookie，试试其他关键词。'));
  $('cookie-list').replaceChildren(fragment);
}

async function useCurrentTab(quiet = false) {
  const initialRevision = revision;
  const requestTabRevision = ++tabRevision;
  try {
    const tab = floating
      ? await chrome.runtime.sendMessage({ type: 'FLOAT_CONTEXT' })
      : sourceTab !== null
        ? await chrome.tabs.get(Number(sourceTab))
        : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
    const target = parseTarget(tab?.url || '');
    if (revision !== initialRevision || tabRevision !== requestTabRevision) return;
    $('url').value = target.href;
    clearResults();
    status('已填入当前页面，点击读取获取 Cookie。');
  } catch {
    if (!quiet && revision === initialRevision && tabRevision === requestTabRevision) {
      status('当前页面无法读取网址，请手动输入 HTTP 或 HTTPS 网站地址。', 'error');
    }
  }
}

$('url').addEventListener('input', () => {
  clearResults();
  status('网址已更改，请点击读取。');
});
$('current-tab').addEventListener('click', () => useCurrentTab());
$('search').addEventListener('input', renderCookies);
$('reveal').addEventListener('change', renderCookies);

$('target-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  clearResults();
  const requestRevision = revision;
  try {
    const target = parseTarget($('url').value);
    $('url').value = target.href;
    setBusy(true);
    status('正在申请网站权限并读取…');
    // Keep the request directly in the user gesture, before any other await.
    const allowed = await chrome.permissions.request({ origins: permissionOrigins(target) });
    if (revision !== requestRevision) return;
    if (!allowed) throw new Error('未获得网站权限。你可以再次点击读取并允许访问。');
    const found = await chrome.cookies.getAll({ url: target.href });
    if (revision !== requestRevision) return;
    cookies = found;
    resultUrl = target;
    if (cookies.length) {
      $('results').hidden = false;
      $('empty').hidden = true;
      // Query strings can contain secrets and do not affect cookie URL matching.
      $('scope').textContent = `${target.origin}${target.pathname} · 非分区 Cookie`;
      renderCookies();
      status(`已读取 ${cookies.length} 个 Cookie，登录状态需在网站确认。`);
    } else {
      $('empty-title').textContent = '这个网址还没有 Cookie';
      $('empty-description').textContent = '打开网站并完成登录后重新读取。也可以检查网址的协议、子域名和路径。';
      status('读取完成，当前浏览器中没有匹配的非分区 Cookie。');
    }
    await renderPermissions();
  } catch (error) {
    if (revision === requestRevision) status(error.message || '读取失败，请重试。', 'error');
  } finally {
    if (revision === requestRevision) setBusy(false);
  }
});

$('open-site').addEventListener('click', async () => {
  const initialRevision = revision;
  $('open-site').disabled = true;
  try {
    const target = parseTarget($('url').value);
    await chrome.tabs.create({ url: target.href });
  } catch (error) {
    if (revision === initialRevision) status(error.message || '无法打开网站。', 'error');
  } finally {
    $('open-site').disabled = false;
  }
});

$('copy-header').addEventListener('click', () => {
  if (!resultUrl || !cookies.length) return;
  try {
    void copyText(cookieHeader(cookies), `已复制全部 ${cookies.length} 个 Cookie，可用作 Cookie 请求头的值。`);
  } catch (error) {
    status(error.message, 'error');
  }
});

$('export-json').addEventListener('click', () => {
  if (!resultUrl || !cookies.length) return;
  let blobUrl;
  let anchor;
  try {
    const blob = new Blob([JSON.stringify(cookies, null, 2)], { type: 'application/json;charset=utf-8' });
    blobUrl = URL.createObjectURL(blob);
    anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = exportFilename(resultUrl);
    document.body.append(anchor);
    anchor.click();
    status(`已发起导出全部 ${cookies.length} 个 Cookie，请查看浏览器下载列表。`);
  } catch {
    status('导出失败，请重试，或使用复制 Cookie 字符串。', 'error');
  } finally {
    anchor?.remove();
    if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  }
});

async function renderPermissions() {
  const requestRevision = ++permissionsRevision;
  try {
    const { origins = [] } = await chrome.permissions.getAll();
    if (requestRevision !== permissionsRevision) return;
    const fragment = document.createDocumentFragment();
    for (const origin of origins) {
      const row = element('div', 'permission-row', '');
      row.append(element('span', '', origin));
      const remove = element('button', 'text-button', '撤销授权');
      remove.type = 'button';
      remove.addEventListener('click', async () => {
        remove.disabled = true;
        try {
          const removed = await chrome.permissions.remove({ origins: [origin] });
          if (!removed) throw new Error('无法撤销，请在浏览器扩展设置中管理权限。');
          clearResults();
          status('已撤销网站授权并清空当前结果。');
          await renderPermissions();
        } catch (error) {
          status(error.message, 'error');
          remove.disabled = false;
        }
      });
      row.append(remove);
      fragment.append(row);
    }
    if (!origins.length) fragment.append(element('p', '', '暂无持久网站授权。当前页面的临时权限由浏览器管理。'));
    $('permissions-list').replaceChildren(fragment);
  } catch {
    if (requestRevision === permissionsRevision) $('permissions-list').textContent = '暂时无法读取权限列表。';
  }
}

chrome.permissions.onRemoved.addListener(() => {
  clearResults();
  status('网站权限已变更，请重新读取。');
  void renderPermissions();
});
$('refresh-permissions').addEventListener('click', renderPermissions);
for (const [id, type] of [['collapse-panel', 'FLOAT_COLLAPSE'], ['hide-floating', 'FLOAT_HIDE'], ['detach-panel', 'FLOAT_DETACH']]) {
  $(id).addEventListener('click', () => {
    void chrome.runtime.sendMessage({ type }).then(result => {
      if (!result?.ok) status('操作未完成，请点击浏览器工具栏插件图标重试。', 'error');
    }).catch(() => status('插件已更新，请刷新网页后重试。', 'error'));
  });
}
document.addEventListener('keydown', event => {
  if (floating && event.key === 'Escape') $('collapse-panel').click();
});
void useCurrentTab(true);
void renderPermissions();

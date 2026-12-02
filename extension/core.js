import { getDomain } from './vendor/tldts.js';

export function parseTarget(input) {
  const value = input.trim();
  if (!value) throw new Error('请先输入网站地址。');
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(value);
  const isHostPort = /^[^/:\s]+:\d+(?:[/?#]|$)/.test(value);
  let url;
  try {
    url = new URL(hasScheme && !isHostPort ? value : `https://${value}`);
  } catch {
    throw new Error('网址格式不正确，请输入完整的网站地址。');
  }
  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new Error('只支持 HTTP 和 HTTPS 网站，不能读取浏览器内部页面。');
  }
  if (!url.hostname || url.username || url.password) {
    throw new Error('请输入有效网址，网址中不能包含用户名或密码。');
  }
  return url;
}

export function permissionOrigins(url) {
  const hosts = [url.hostname];
  let host = url.hostname;
  // A parent-domain Cookie requires permission for its own domain, even when
  // getAll({ url }) is filtering by a child host. Never include public suffixes
  // (co.uk), private suffixes (github.io), siblings, or wildcard subdomains.
  const domain = getDomain(host, { allowPrivateDomains: true });
  if (domain && (host === domain || host.endsWith(`.${domain}`))) {
    while (host !== domain) {
      host = host.slice(host.indexOf('.') + 1);
      hosts.push(host);
    }
  }
  // Chromium checks non-Secure cookies against an HTTP cookie URL, even when
  // reading cookies for an HTTPS page. Both schemes are needed for HTTPS.
  const schemes = url.protocol === 'https:' ? ['https:', 'http:'] : ['http:'];
  return hosts.flatMap(name => schemes.map(scheme => `${scheme}//${name}/*`));
}

export function cookieHeader(cookies) {
  // Preserve API order (longer paths first) and duplicate names on different paths.
  if (cookies.some(({ name, value }) => /[\r\n]/.test(name + value))) {
    throw new Error('Cookie 含有换行，无法安全转换成请求头；请使用 JSON 导出。');
  }
  return cookies.map(({ name, value }) => name ? `${name}=${value}` : value).join('; ');
}

export function filterCookies(cookies, query) {
  const term = query.trim().toLowerCase();
  return cookies.filter(cookie =>
    [cookie.name, cookie.domain, cookie.path].some(value => value.toLowerCase().includes(term))
  );
}

export function exportFilename(url) {
  return `cookies-${url.hostname.replace(/[^a-z\d.-]/gi, '_')}.json`;
}


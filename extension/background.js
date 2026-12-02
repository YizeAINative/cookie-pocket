const FLOAT_SCRIPT_ID = 'cookie-pocket-floating';
let registrationQueue = Promise.resolve();

async function activateTab(tab) {
  if (!tab?.id) return;
  try {
    if (!/^https?:\/\//i.test(tab.url || '')) throw new Error('Restricted page');
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'FLOAT_TOGGLE' }, { frameId: 0 });
    } catch {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['floating.js'] });
    }
  } catch {
    await chrome.windows.create({ url: chrome.runtime.getURL('popup.html?standalone=1'), type: 'popup', width: 500, height: 740 });
  }
}

chrome.action.onClicked.addListener(tab => { void activateTab(tab); });

function syncFloatingSites() {
  registrationQueue = registrationQueue.catch(() => {}).then(async () => {
    const { origins = [] } = await chrome.permissions.getAll();
    const matches = [...new Set(origins.filter(origin => /^https?:\/\//.test(origin)))].sort();
    const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [FLOAT_SCRIPT_ID] });
    if (!matches.length) {
      if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [FLOAT_SCRIPT_ID] });
      return;
    }
    const script = { id: FLOAT_SCRIPT_ID, matches, js: ['floating.js'], allFrames: false, runAt: 'document_idle', persistAcrossSessions: true };
    if (existing.length) await chrome.scripting.updateContentScripts([script]);
    else await chrome.scripting.registerContentScripts([script]);
  });
  return registrationQueue;
}

for (const event of [chrome.runtime.onInstalled, chrome.runtime.onStartup, chrome.permissions.onAdded, chrome.permissions.onRemoved]) {
  event.addListener(() => { void syncFloatingSites().catch(() => {}); });
}
void syncFloatingSites().catch(() => {});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Only extension-owned UI may control a panel. Cookie values never travel
  // through content scripts, page messages, or this service worker.
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('popup.html'))) return;
  if (!['FLOAT_CONTEXT', 'FLOAT_COLLAPSE', 'FLOAT_HIDE', 'FLOAT_DETACH'].includes(message?.type)) return;
  void (async () => {
    if (message.type === 'FLOAT_CONTEXT') {
      if (!sender.tab?.id) return { ok: false };
      const tab = await chrome.tabs.get(sender.tab.id);
      return { ok: true, url: tab.url || '', tabId: tab.id };
    }
    if (!sender.tab?.id) return { ok: false };
    if (message.type === 'FLOAT_DETACH') {
      await chrome.windows.create({ url: chrome.runtime.getURL(`popup.html?standalone=1&sourceTab=${sender.tab.id}`), type: 'popup', width: 500, height: 740 });
    }
    await chrome.tabs.sendMessage(sender.tab.id, { type: message.type === 'FLOAT_HIDE' ? 'FLOAT_HIDE' : 'FLOAT_COLLAPSE' }, { frameId: 0 });
    return { ok: true };
  })().then(respond, () => respond({ ok: false }));
  return true;
});

import { executeScript, getLocal, getSync, queryTabs, setLocal } from '../shared/chrome.js';

const BLOCK_MENU_ID = 'add-page-to-notes';

function normalizeHostname(value) {
  return value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
}

function isBlocked(hostname, blockedSites) {
  const normalized = normalizeHostname(hostname);
  return blockedSites.some((blocked) => {
    const blockedHost = normalizeHostname(blocked);
    return normalized === blockedHost || normalized.endsWith(`.${blockedHost}`);
  });
}

async function getBlockedSites() {
  const result = await getSync({ blockedSites: [] });
  return result.blockedSites ?? [];
}

async function getSessions() {
  const result = await getLocal({ sessions: {} });
  return result.sessions ?? {};
}

async function saveSession(name) {
  const tabs = await queryTabs({ currentWindow: true });
  const urls = tabs.map((tab) => tab.url).filter(Boolean);
  const sessions = await getSessions();
  sessions[name] = urls;
  await setLocal({ sessions });
  return { ok: true };
}

async function restoreSession(name) {
  const sessions = await getSessions();
  const urls = sessions[name] ?? [];

  if (urls.length === 0) {
    return { ok: false, error: 'Session not found' };
  }

  const windowResult = await chrome.windows.create({ url: urls[0], focused: true });
  const windowId = windowResult.id;

  if (windowId == null) {
    return { ok: false, error: 'Failed to create session window' };
  }

  for (const url of urls.slice(1)) {
    await chrome.tabs.create({ url, windowId });
  }

  return { ok: true };
}

async function saveNotes(notes) {
  await setLocal({ notes });
  return { ok: true };
}

async function appendToNotes(entry) {
  const current = await getLocal({ notes: '' });
  const existing = current.notes ?? '';
  const separator = existing && !existing.endsWith('\n') ? '\n' : '';
  const notes = `${existing}${separator}${entry}`;
  await setLocal({ notes });
  return { ok: true };
}

async function blockCurrentPage(tabId) {
  await executeScript(
    { tabId },
    () => {
      document.title = 'Page Blocked';
      document.body.innerHTML = '<main style="font-family: sans-serif; padding: 48px;"><h1 data-testid="blocked-message">Page Blocked</h1><p>This page is blocked by Productivity Suite.</p></main>';
      document.body.style.margin = '0';
      document.body.style.background = '#111827';
      document.body.style.color = '#f8fafc';
    },
  );
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: BLOCK_MENU_ID,
    title: 'Add page to notes',
    contexts: ['page'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== BLOCK_MENU_ID || !tab?.url) {
    return;
  }

  const title = tab.title?.trim() || 'Untitled page';
  const entry = `- [${title}](${tab.url})`;
  await appendToNotes(entry);
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'save-session') {
    const fallbackName = `session-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}`;
    await saveSession(fallbackName);
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  const candidateUrl = changeInfo.url ?? tab.url;
  if (!candidateUrl) {
    return;
  }

  let hostname;
  try {
    hostname = new URL(candidateUrl).hostname;
  } catch {
    return;
  }

  const blockedSites = await getBlockedSites();
  if (!isBlocked(hostname, blockedSites)) {
    return;
  }

  if (changeInfo.status === 'loading' || changeInfo.status === 'complete' || changeInfo.url) {
    await blockCurrentPage(tabId);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const run = async () => {
    switch (message?.type) {
      case 'save-session':
        return await saveSession(message.name);
      case 'restore-session':
        return await restoreSession(message.name);
      case 'save-notes':
        return await saveNotes(message.notes);
      case 'append-to-notes':
        return await appendToNotes(message.entry);
      default:
        return { ok: false, error: 'Unknown message' };
    }
  };

  run()
    .then((result) => sendResponse(result))
    .catch((error) => sendResponse({ ok: false, error: error.message }));

  return true;
});
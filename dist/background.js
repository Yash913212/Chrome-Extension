// src/shared/chrome.js
function getLocal(keys) {
  if (!chrome?.storage?.local) {
    return Promise.resolve(readMockStorage("local", keys));
  }
  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (items) => resolve(items));
  });
}
function getSync(keys) {
  if (!chrome?.storage?.sync) {
    return Promise.resolve(readMockStorage("sync", keys));
  }
  return new Promise((resolve) => {
    chrome.storage.sync.get(keys, (items) => resolve(items));
  });
}
function setLocal(items) {
  if (!chrome?.storage?.local) {
    writeMockStorage("local", items);
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(items, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}
function queryTabs(queryInfo) {
  if (!chrome?.tabs?.query) {
    return Promise.resolve([]);
  }
  return new Promise((resolve, reject) => {
    chrome.tabs.query(queryInfo, (tabs) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(tabs);
    });
  });
}
function executeScript(target, func) {
  if (!chrome?.scripting?.executeScript) {
    return Promise.reject(new Error("Chrome scripting unavailable"));
  }
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript({ target, func }, (results) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(results ?? []);
    });
  });
}
var MOCK_STORAGE_PREFIX = "productivity-suite-mock-storage";
function getMockBucket(area) {
  try {
    const raw = globalThis.localStorage?.getItem(`${MOCK_STORAGE_PREFIX}:${area}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function setMockBucket(area, bucket) {
  try {
    globalThis.localStorage?.setItem(`${MOCK_STORAGE_PREFIX}:${area}`, JSON.stringify(bucket));
  } catch {
  }
}
function readMockStorage(area, keys) {
  const bucket = getMockBucket(area);
  if (Array.isArray(keys)) {
    return Object.fromEntries(keys.map((key) => [key, bucket[key]]));
  }
  if (typeof keys === "string") {
    return { [keys]: bucket[keys] };
  }
  if (keys && typeof keys === "object") {
    return Object.fromEntries(
      Object.entries(keys).map(([key, defaultValue]) => [key, bucket[key] ?? defaultValue])
    );
  }
  return bucket;
}
function writeMockStorage(area, items) {
  const bucket = getMockBucket(area);
  setMockBucket(area, { ...bucket, ...items });
}

// src/background/service-worker.js
var BLOCK_MENU_ID = "add-page-to-notes";
function normalizeHostname(value) {
  return value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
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
    return { ok: false, error: "Session not found" };
  }
  const windowResult = await chrome.windows.create({ url: urls[0], focused: true });
  const windowId = windowResult.id;
  if (windowId == null) {
    return { ok: false, error: "Failed to create session window" };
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
  const current = await getLocal({ notes: "" });
  const existing = current.notes ?? "";
  const separator = existing && !existing.endsWith("\n") ? "\n" : "";
  const notes = `${existing}${separator}${entry}`;
  await setLocal({ notes });
  return { ok: true };
}
async function blockCurrentPage(tabId) {
  await executeScript(
    { tabId },
    () => {
      document.title = "Page Blocked";
      document.body.innerHTML = '<main style="font-family: sans-serif; padding: 48px;"><h1 data-testid="blocked-message">Page Blocked</h1><p>This page is blocked by Productivity Suite.</p></main>';
      document.body.style.margin = "0";
      document.body.style.background = "#111827";
      document.body.style.color = "#f8fafc";
    }
  );
}
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: BLOCK_MENU_ID,
    title: "Add page to notes",
    contexts: ["page"]
  });
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== BLOCK_MENU_ID || !tab?.url) {
    return;
  }
  const title = tab.title?.trim() || "Untitled page";
  const entry = `- [${title}](${tab.url})`;
  await appendToNotes(entry);
});
chrome.commands.onCommand.addListener(async (command) => {
  if (command === "save-session") {
    const fallbackName = `session-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 19).replace(/[:T]/g, "-")}`;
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
  if (changeInfo.status === "loading" || changeInfo.status === "complete" || changeInfo.url) {
    await blockCurrentPage(tabId);
  }
});
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const run = async () => {
    switch (message?.type) {
      case "save-session":
        return await saveSession(message.name);
      case "restore-session":
        return await restoreSession(message.name);
      case "save-notes":
        return await saveNotes(message.notes);
      case "append-to-notes":
        return await appendToNotes(message.entry);
      default:
        return { ok: false, error: "Unknown message" };
    }
  };
  run().then((result) => sendResponse(result)).catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});
//# sourceMappingURL=background.js.map

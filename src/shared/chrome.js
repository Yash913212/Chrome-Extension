export function getLocal(keys) {
  if (!chrome?.storage?.local) {
    return Promise.resolve(readMockStorage('local', keys));
  }

  return new Promise((resolve) => {
    chrome.storage.local.get(keys, (items) => resolve(items));
  });
}

export function getSync(keys) {
  if (!chrome?.storage?.sync) {
    return Promise.resolve(readMockStorage('sync', keys));
  }

  return new Promise((resolve) => {
    chrome.storage.sync.get(keys, (items) => resolve(items));
  });
}

export function setLocal(items) {
  if (!chrome?.storage?.local) {
    writeMockStorage('local', items);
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

export function setSync(items) {
  if (!chrome?.storage?.sync) {
    writeMockStorage('sync', items);
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    chrome.storage.sync.set(items, () => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve();
    });
  });
}

export function sendMessage(message) {
  if (!chrome?.runtime?.sendMessage) {
    return handleMockMessage(message);
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(response);
    });
  });
}

export function queryTabs(queryInfo) {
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

export function createWindow(createData) {
  if (!chrome?.windows?.create) {
    return Promise.reject(new Error('Chrome windows unavailable'));
  }

  return new Promise((resolve, reject) => {
    chrome.windows.create(createData, (win) => {
      const error = chrome.runtime.lastError;
      if (error || !win) {
        reject(new Error(error?.message ?? 'Failed to create window'));
        return;
      }
      resolve(win);
    });
  });
}

export function createTab(createProperties) {
  if (!chrome?.tabs?.create) {
    return Promise.reject(new Error('Chrome tabs unavailable'));
  }

  return new Promise((resolve, reject) => {
    chrome.tabs.create(createProperties, (tab) => {
      const error = chrome.runtime.lastError;
      if (error || !tab) {
        reject(new Error(error?.message ?? 'Failed to create tab'));
        return;
      }
      resolve(tab);
    });
  });
}

export function executeScript(target, func) {
  if (!chrome?.scripting?.executeScript) {
    return Promise.reject(new Error('Chrome scripting unavailable'));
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

const MOCK_STORAGE_PREFIX = 'productivity-suite-mock-storage';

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
    // Ignore preview-environment storage failures.
  }
}

function readMockStorage(area, keys) {
  const bucket = getMockBucket(area);

  if (Array.isArray(keys)) {
    return Object.fromEntries(keys.map((key) => [key, bucket[key]]));
  }

  if (typeof keys === 'string') {
    return { [keys]: bucket[keys] };
  }

  if (keys && typeof keys === 'object') {
    return Object.fromEntries(
      Object.entries(keys).map(([key, defaultValue]) => [key, bucket[key] ?? defaultValue]),
    );
  }

  return bucket;
}

function writeMockStorage(area, items) {
  const bucket = getMockBucket(area);
  setMockBucket(area, { ...bucket, ...items });
}

async function handleMockMessage(message) {
  const local = getMockBucket('local');
  const sync = getMockBucket('sync');

  switch (message?.type) {
    case 'save-session': {
      const sessions = local.sessions ?? {};
      sessions[message.name] = sessions[message.name] ?? [];
      local.sessions = sessions;
      setMockBucket('local', local);
      return { ok: true };
    }
    case 'restore-session':
      return { ok: true };
    case 'save-notes':
      local.notes = message.notes ?? '';
      setMockBucket('local', local);
      return { ok: true };
    case 'append-to-notes': {
      const existing = local.notes ?? '';
      const separator = existing && !existing.endsWith('\n') ? '\n' : '';
      local.notes = `${existing}${separator}${message.entry ?? ''}`;
      setMockBucket('local', local);
      return { ok: true };
    }
    case 'add-blocked-site': {
      const blockedSites = new Set(sync.blockedSites ?? []);
      if (message.hostname) {
        blockedSites.add(message.hostname);
      }
      sync.blockedSites = [...blockedSites];
      setMockBucket('sync', sync);
      return { ok: true };
    }
    default:
      return { ok: false, error: 'Chrome runtime unavailable' };
  }
}

export function downloadBlob(filename, data, mimeType = 'application/json') {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
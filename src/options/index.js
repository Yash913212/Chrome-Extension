import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getSync, setSync, getLocal, downloadBlob } from '../shared/chrome.js';

function OptionsApp() {
  const [blockedSites, setBlockedSites] = useState([]);
  const [hostname, setHostname] = useState('');
  const [message, setMessage] = useState('');

  async function refresh() {
    const result = await getSync({ blockedSites: [] });
    setBlockedSites(result.blockedSites ?? []);
  }

  useEffect(() => {
    void refresh();
  }, []);

  const sortedSites = useMemo(() => [...blockedSites].sort(), [blockedSites]);

  async function addBlockedSite() {
    const next = hostname.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    if (!next) {
      setMessage('Enter a hostname to block.');
      return;
    }

    const updated = Array.from(new Set([...blockedSites, next]));
    await setSync({ blockedSites: updated });
    setHostname('');
    setMessage(`Blocked ${next}`);
    setBlockedSites(updated);
  }

  async function exportData() {
    const local = await getLocal({ sessions: {}, notes: '' });
    const sync = await getSync({ blockedSites: [] });

    const payload = {
      sessions: local.sessions ?? {},
      notes: local.notes ?? '',
      blockedSites: sync.blockedSites ?? [],
    };

    downloadBlob('productivity_suite_export.json', JSON.stringify(payload, null, 2));
    setMessage('Export started.');
  }

  return (
    <main style={{ maxWidth: 920, margin: '0 auto', padding: '40px 24px 60px' }}>
      <style>{`
        .card { background: rgba(255,255,255,0.74); border: 1px solid rgba(24, 33, 51, 0.12); border-radius: 24px; padding: 22px; box-shadow: 0 24px 80px rgba(34, 46, 68, 0.18); backdrop-filter: blur(10px); margin-bottom: 18px; }
        .title { margin: 0 0 8px; font-size: 32px; }
        .muted { color: rgba(23, 32, 51, 0.68); }
        .button { appearance: none; border: 0; border-radius: 999px; padding: 10px 16px; cursor: pointer; font-weight: 700; color: #fffaf1; background: linear-gradient(135deg, #0f766e, #2563eb); }
        input { width: 100%; box-sizing: border-box; border-radius: 14px; border: 1px solid rgba(23, 32, 51, 0.15); background: rgba(255,255,255,0.9); padding: 12px 14px; font-size: 15px; }
        .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .site-list { display: grid; gap: 10px; margin-top: 14px; }
        .site { padding: 12px 14px; border-radius: 14px; background: rgba(15, 118, 110, 0.08); }
      `}</style>

      <section className="card">
        <h1 className="title">Options</h1>
        <p className="muted">Manage the synced blocklist and export all stored data.</p>
        {message ? <p className="muted" role="status">{message}</p> : null}
        <div className="row" style={{ marginTop: 16 }}>
          <input
            data-testid="block-hostname-input"
            value={hostname}
            onChange={(event) => setHostname(event.target.value)}
            placeholder="facebook.com"
            aria-label="Hostname to block"
          />
          <button className="button" data-testid="add-block-btn" onClick={() => void addBlockedSite()}>Add Hostname</button>
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Blocked Sites</h2>
        <div data-testid="blocked-sites-list" className="site-list">
          {sortedSites.length === 0 ? <p className="muted">No blocked sites configured.</p> : null}
          {sortedSites.map((site) => (
            <div className="site" key={site}>{site}</div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Data Export</h2>
        <p className="muted">Downloads a single JSON file containing sessions, notes, and the blocklist.</p>
        <button className="button" data-testid="export-data-btn" onClick={() => void exportData()}>Export Data</button>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<OptionsApp />);
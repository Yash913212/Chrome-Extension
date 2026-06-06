import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getLocal, sendMessage } from '../shared/chrome.js';

function Shell({ children }) {
  return (
    <div style={{ padding: 16, minWidth: 360 }}>
      <style>{`
        .panel { background: rgba(8, 15, 31, 0.72); border: 1px solid rgba(255,255,255,0.12); border-radius: 18px; padding: 14px; margin-bottom: 12px; box-shadow: 0 24px 60px rgba(0,0,0,0.28); backdrop-filter: blur(14px); }
        .title { margin: 0 0 10px; font-size: 18px; letter-spacing: 0.02em; }
        .muted { color: rgba(235, 243, 255, 0.76); font-size: 12px; }
        .button { appearance: none; border: 0; border-radius: 999px; padding: 10px 14px; cursor: pointer; font-weight: 700; color: #08111f; background: linear-gradient(135deg, #f9d423, #ff6f61); }
        .button.secondary { background: rgba(255,255,255,0.14); color: #f4f7fb; border: 1px solid rgba(255,255,255,0.16); }
        .button-row { display: flex; gap: 8px; flex-wrap: wrap; }
        textarea { width: 100%; box-sizing: border-box; min-height: 110px; resize: vertical; border-radius: 14px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06); color: #f9fbff; padding: 12px; outline: none; }
        .session-card { padding: 10px 12px; border-radius: 14px; background: rgba(255,255,255,0.05); margin-top: 8px; }
        .session-card h4 { margin: 0 0 4px; }
        .session-card p { margin: 0 0 8px; }
      `}</style>
      {children}
    </div>
  );
}

function PopupApp() {
  const [state, setState] = useState({ sessions: {}, notes: '', error: '' });
  const [notesText, setNotesText] = useState('');
  const [sessionName, setSessionName] = useState('');

  async function refresh() {
    const { sessions = {}, notes = '' } = await getLocal({ sessions: {}, notes: '' });
    setState({ sessions, notes, error: '' });
    setNotesText(notes);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleSaveSession() {
    const promptName = sessionName.trim() || window.prompt('Name this session')?.trim();
    if (!promptName) {
      return;
    }

    const response = await sendMessage({ type: 'save-session', name: promptName });
    if (!response.ok) {
      setState((current) => ({ ...current, error: response.error ?? 'Failed to save session' }));
      return;
    }

    setSessionName('');
    await refresh();
  }

  async function handleRestoreSession(name) {
    const response = await sendMessage({ type: 'restore-session', name });
    if (!response.ok) {
      setState((current) => ({ ...current, error: response.error ?? 'Failed to restore session' }));
    }
  }

  async function handleSaveNotes() {
    const response = await sendMessage({ type: 'save-notes', notes: notesText });
    if (!response.ok) {
      setState((current) => ({ ...current, error: response.error ?? 'Failed to save notes' }));
      return;
    }

    await refresh();
  }

  return (
    <Shell>
      <div className="panel">
        <h1 className="title">Productivity Suite</h1>
        <p className="muted">Session control, notes, and quick access to settings.</p>
        {state.error ? <p className="muted" role="alert">{state.error}</p> : null}
        <input
          data-testid="session-name-input"
          value={sessionName}
          onChange={(event) => setSessionName(event.target.value)}
          placeholder="Session name"
          aria-label="Session name"
          style={{
            width: '100%',
            boxSizing: 'border-box',
            marginBottom: 10,
            borderRadius: 14,
            border: '1px solid rgba(255,255,255,0.12)',
            background: 'rgba(255,255,255,0.06)',
            color: '#f9fbff',
            padding: '12px',
            outline: 'none',
          }}
        />
        <div className="button-row">
          <button className="button" data-testid="save-session-btn" onClick={() => void handleSaveSession()}>Save Current Window</button>
          <button className="button secondary" data-testid="open-options-btn" onClick={() => chrome.runtime.openOptionsPage()}>Open Options</button>
        </div>
      </div>

      <div className="panel">
        <h2 className="title">Saved Sessions</h2>
        <div data-testid="sessions-list">
          {Object.keys(state.sessions).length === 0 ? <p className="muted">No saved sessions yet.</p> : null}
          {Object.entries(state.sessions).map(([name, urls]) => (
            <div className="session-card" key={name}>
              <h4>{name}</h4>
              <p className="muted">{urls.length} tabs</p>
              <button className="button secondary" data-testid={`restore-session-${name}`} onClick={() => void handleRestoreSession(name)}>Restore</button>
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <h2 className="title">Notes</h2>
        <textarea
          data-testid="notes-textarea"
          value={notesText}
          onChange={(event) => setNotesText(event.target.value)}
          placeholder="Write markdown notes here..."
        />
        <div className="button-row" style={{ marginTop: 10 }}>
          <button className="button" data-testid="save-notes-btn" onClick={() => void handleSaveNotes()}>Save Notes</button>
        </div>
      </div>
    </Shell>
  );
}

createRoot(document.getElementById('root')).render(<PopupApp />);
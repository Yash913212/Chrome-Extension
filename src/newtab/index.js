import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { getLocal } from '../shared/chrome.js';
import { renderMarkdown } from '../shared/markdown.js';

function NewTabApp() {
  const [notes, setNotes] = useState('');
  const [sessions, setSessions] = useState({});

  useEffect(() => {
    void (async () => {
      const data = await getLocal({ notes: '', sessions: {} });
      setNotes(data.notes ?? '');
      setSessions(data.sessions ?? {});
    })();
  }, []);

  const renderedNotes = useMemo(() => renderMarkdown(notes || 'No notes saved yet.'), [notes]);

  return (
    <main style={{ minHeight: '100vh', padding: '48px 28px' }}>
      <style>{`
        .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; max-width: 1200px; margin: 0 auto; }
        .hero { max-width: 1200px; margin: 0 auto 22px; }
        .hero h1 { margin: 0; font-size: clamp(36px, 6vw, 68px); line-height: 0.98; letter-spacing: -0.05em; }
        .hero p { max-width: 700px; color: rgba(248, 250, 252, 0.82); font-size: 16px; }
        .panel { background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(255,255,255,0.12); border-radius: 24px; padding: 20px; box-shadow: 0 24px 90px rgba(15,23,42,0.36); backdrop-filter: blur(14px); }
        .panel h2 { margin-top: 0; }
        .markdown :is(h1, h2, h3, p, ul) { margin-top: 0; }
        .markdown a { color: #fde68a; }
        .session { padding: 12px 14px; border-radius: 14px; background: rgba(255,255,255,0.06); margin-top: 10px; }
        .session small { color: rgba(248,250,252,0.72); }
      `}</style>

      <section className="hero">
        <h1>Productivity Suite</h1>
        <p>Your notes and saved tab sessions, ready the moment a new tab opens.</p>
      </section>

      <section className="grid">
        <article className="panel" data-testid="widget-notes">
          <h2>Notes</h2>
          <div className="markdown" dangerouslySetInnerHTML={{ __html: renderedNotes }} />
        </article>

        <article className="panel" data-testid="widget-sessions">
          <h2>Saved Sessions</h2>
          {Object.keys(sessions).length === 0 ? <p>No sessions yet.</p> : null}
          {Object.entries(sessions).map(([name, urls]) => (
            <div className="session" key={name}>
              <strong>{name}</strong>
              <br />
              <small>{urls.length} tabs saved</small>
            </div>
          ))}
        </article>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<NewTabApp />);
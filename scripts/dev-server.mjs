import { createServer } from 'node:http';

const port = Number.parseInt(process.env.PORT ?? '3000', 10);

const state = {
  sessions: {},
  notes: '',
  blockedSites: [],
};

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  response.end(body);
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(new Error('Request body must be valid JSON'));
      }
    });
    request.on('error', reject);
  });
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  try {
    if (request.method === 'GET' && url.pathname === '/health') {
      sendJson(response, 200, { ok: true, port, service: 'productivity-suite-dev-api' });
      return;
    }

    if (request.method === 'GET' && url.pathname === '/api/state') {
      sendJson(response, 200, state);
      return;
    }

    if (request.method === 'PUT' && url.pathname === '/api/state') {
      const body = await readRequestBody(request);
      state.sessions = typeof body.sessions === 'object' && body.sessions ? body.sessions : state.sessions;
      state.notes = typeof body.notes === 'string' ? body.notes : state.notes;
      state.blockedSites = Array.isArray(body.blockedSites) ? body.blockedSites : state.blockedSites;
      sendJson(response, 200, state);
      return;
    }

    if (request.method === 'GET' && url.pathname === '/api/sessions') {
      sendJson(response, 200, { sessions: state.sessions });
      return;
    }

    if (request.method === 'POST' && url.pathname === '/api/sessions') {
      const body = await readRequestBody(request);
      if (typeof body.name !== 'string' || !body.name.trim()) {
        sendJson(response, 400, { ok: false, error: 'name is required' });
        return;
      }

      state.sessions[body.name.trim()] = Array.isArray(body.urls) ? body.urls : [];
      sendJson(response, 201, { ok: true, sessions: state.sessions });
      return;
    }

    if (request.method === 'GET' && url.pathname === '/api/notes') {
      sendJson(response, 200, { notes: state.notes });
      return;
    }

    if (request.method === 'PUT' && url.pathname === '/api/notes') {
      const body = await readRequestBody(request);
      state.notes = typeof body.notes === 'string' ? body.notes : '';
      sendJson(response, 200, { ok: true, notes: state.notes });
      return;
    }

    if (request.method === 'GET' && url.pathname === '/api/blocked-sites') {
      sendJson(response, 200, { blockedSites: state.blockedSites });
      return;
    }

    if (request.method === 'PUT' && url.pathname === '/api/blocked-sites') {
      const body = await readRequestBody(request);
      state.blockedSites = Array.isArray(body.blockedSites) ? body.blockedSites : [];
      sendJson(response, 200, { ok: true, blockedSites: state.blockedSites });
      return;
    }

    sendJson(response, 404, { ok: false, error: 'Not found' });
  } catch (error) {
    sendJson(response, 400, { ok: false, error: error.message });
  }
});

server.listen(port, () => {
  console.log(`Dev API listening on http://localhost:${port}`);
});
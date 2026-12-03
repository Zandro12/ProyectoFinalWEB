import http from 'node:http';
import worker from '../../../serverless/src/index.js';

/**
 * Levanta un servidor HTTP local que ejecuta el Worker REAL de serverless/src con un bucket R2 en memoria.
 * Modos para simular fallos del servicio externo: ok | error | slow | foreign-key.
 */
export const WORKER_TOKEN = 'token_de_prueba_del_worker';

export function createMemoryBucket() {
  const objects = new Map();
  return {
    objects,
    async put(key, value, options) {
      objects.set(key, { value: Buffer.from(value), options });
    },
  };
}

export async function startFakeWorker({ mode = 'ok' } = {}) {
  const bucket = createMemoryBucket();
  const state = { mode, calls: 0, lastBody: null };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    state.calls += 1;
    try {
      state.lastBody = body.length ? JSON.parse(body.toString()) : null;
    } catch {
      state.lastBody = null;
    }

    if (state.mode === 'error') {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: false, message: 'falla simulada' }));
    }
    if (state.mode === 'slow') {
      return setTimeout(() => res.end('{}'), 3000);
    }

    const request = new Request(`http://worker${req.url}`, {
      method: req.method,
      headers: req.headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
    });
    const response = await worker.fetch(request, { REPORTS_BUCKET: bucket, REPORTS_WORKER_TOKEN: WORKER_TOKEN });
    let payload = Buffer.from(await response.arrayBuffer());

    if (state.mode === 'foreign-key' && response.status === 201) {
      const data = JSON.parse(payload.toString());
      payload = Buffer.from(JSON.stringify({ ...data, key: 'reports/otro-evento/archivo.pdf' }));
    }
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(payload);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    bucket,
    state,
    setMode: (m) => { state.mode = m; },
    close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }),
  };
}

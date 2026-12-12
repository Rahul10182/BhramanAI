import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-secret-for-ci';
process.env.FRONTEND_URL = 'http://localhost:5173';

const { default: app } = await import('../src/app.js');

interface MockHttpResult {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  bodyText: string;
  json: () => any;
}

const dispatchRequest = (
  method: string,
  urlPath: string,
  options: { headers?: Record<string, string>; body?: unknown } = {}
): Promise<MockHttpResult> => {
  return new Promise((resolve, reject) => {
    const reqSocket: any = new PassThrough();
    reqSocket.remoteAddress = '127.0.0.1';
    const bodyStr = options.body !== undefined ? JSON.stringify(options.body) : null;

    const req = new http.IncomingMessage(reqSocket);
    req.method = method;
    req.url = urlPath;
    req.headers = {
      host: 'localhost:3000',
      ...(bodyStr !== null
        ? {
            'content-type': 'application/json',
            'content-length': String(Buffer.byteLength(bodyStr)),
          }
        : {}),
      ...Object.fromEntries(
        Object.entries(options.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
      ),
    };

    const resStream = new PassThrough();
    const chunks: Buffer[] = [];
    resStream.on('data', (chunk) => chunks.push(Buffer.from(chunk)));

    const res: any = new http.ServerResponse(req);
    res.assignSocket(resStream as any);
    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const headerEnd = raw.indexOf('\r\n\r\n');
      const bodyText = headerEnd >= 0 ? raw.slice(headerEnd + 4) : raw;
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        bodyText,
        json: () => JSON.parse(bodyText || '{}'),
      });
    });

    app(req as any, res, (err: any) => {
      if (err) reject(err);
    });

    if (bodyStr !== null) {
      req.push(bodyStr);
    }
    req.push(null);
  });
};

test('GET /health returns 200 OK with security headers', async () => {
  const res = await dispatchRequest('GET', '/health');
  assert.equal(res.status, 200);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'DENY');
  const data = res.json();
  assert.equal(data.status, 'OK');
  assert.equal(data.version, '1.0.0');
});

test('CORS blocks disallowed origins with 403', async () => {
  const res = await dispatchRequest('GET', '/health', {
    headers: { Origin: 'https://evil-domain.example' },
  });
  assert.equal(res.status, 403);
  assert.equal(res.json().error, 'CORS policy violation');
});

test('Protected routes enforce authentication (401 when unauthenticated)', async () => {
  const protectedEndpoints = [
    { method: 'GET', path: '/api/auth/me' },
    { method: 'GET', path: '/api/v1/bookings' },
    { method: 'POST', path: '/api/v1/trips/plan', body: {} },
    { method: 'GET', path: '/api/v1/itineraries/60d5ec49f123456789abcdef' },
    { method: 'GET', path: '/api/v1/recommendations/60d5ec49f123456789abcdef' },
    { method: 'GET', path: '/api/v1/chat/' },
    { method: 'POST', path: '/api/v1/agents/weather', body: { destination: 'Goa' } },
    { method: 'POST', path: '/api/v1/agents/maps', body: { source: 'Delhi', destination: 'Goa' } },
    { method: 'POST', path: '/api/v1/agents/events', body: { destination: 'Goa' } },
    { method: 'POST', path: '/api/v1/agents/budget-estimate', body: { destination: 'Goa' } },
    { method: 'POST', path: '/api/v1/agents/compare', body: {} },
    { method: 'GET', path: '/api/v1/trips/60d5ec49f123456789abcdef/calendar.ics' },
  ];

  for (const ep of protectedEndpoints) {
    const res = await dispatchRequest(ep.method, ep.path, {
      ...(ep.body !== undefined ? { body: ep.body } : {}),
    });
    assert.equal(res.status, 401, `Expected 401 for ${ep.method} ${ep.path}, got ${res.status}`);
  }
});

test('Auth register & login endpoints reject invalid payloads with 400', async () => {
  const badReg = await dispatchRequest('POST', '/api/auth/register', {
    body: { name: 'A', email: 'not-an-email', password: '123' },
  });
  assert.equal(badReg.status, 400);
  assert.ok(badReg.json().error);

  const badLogin = await dispatchRequest('POST', '/api/auth/login', {
    body: { email: 'bad', password: '' },
  });
  assert.equal(badLogin.status, 400);
});

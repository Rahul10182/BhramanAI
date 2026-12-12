import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { securityHeaders } from '../src/api/middlewares/security.middleware.js';
import { validate } from '../src/api/middlewares/validate.middleware.js';
import { authMiddleware } from '../src/api/middlewares/auth.middleware.js';

const createMockRes = () => {
  const headers: Record<string, string> = {};
  const removed: string[] = [];
  let statusCode = 200;
  let body: any = null;
  const res: any = {
    setHeader: (k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    },
    removeHeader: (k: string) => {
      removed.push(k);
    },
    status: (code: number) => {
      statusCode = code;
      return res;
    },
    json: (payload: any) => {
      body = payload;
      return res;
    },
    getHeaders: () => headers,
    getRemoved: () => removed,
    getStatus: () => statusCode,
    getBody: () => body,
  };
  return res;
};

test('securityHeaders sets protective HTTP headers', () => {
  const res = createMockRes();
  let nextCalled = false;
  securityHeaders({} as any, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.getHeaders()['x-content-type-options'], 'nosniff');
  assert.equal(res.getHeaders()['x-frame-options'], 'DENY');
  assert.equal(res.getHeaders()['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.ok(res.getRemoved().includes('X-Powered-By'));
});

test('validate middleware passes valid body and rejects invalid body with 400', () => {
  const schema = z.object({ title: z.string().min(3) });
  const mw = validate(schema);

  const okReq: any = { body: { title: 'Goa Trip' } };
  const okRes = createMockRes();
  let nextCalled = false;
  mw(okReq, okRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);

  const badReq: any = { body: { title: 'x' } };
  const badRes = createMockRes();
  let badNext = false;
  mw(badReq, badRes, () => {
    badNext = true;
  });
  assert.equal(badNext, false);
  assert.equal(badRes.getStatus(), 400);
  assert.ok(badRes.getBody().error);
  assert.ok(Array.isArray(badRes.getBody().details));
});

test('authMiddleware blocks unauthenticated requests and allows authenticated ones', () => {
  const unauthReq: any = { isAuthenticated: () => false };
  const unauthRes = createMockRes();
  let next1 = false;
  authMiddleware(unauthReq, unauthRes, () => {
    next1 = true;
  });
  assert.equal(next1, false);
  assert.equal(unauthRes.getStatus(), 401);

  const authReq: any = { isAuthenticated: () => true };
  const authRes = createMockRes();
  let next2 = false;
  authMiddleware(authReq, authRes, () => {
    next2 = true;
  });
  assert.equal(next2, true);
});

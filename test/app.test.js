const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const { createRequestHandler } = require('../src/server');

function createTestContext() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fms-test-'));
  const dataFile = path.join(tempDir, 'farmers.json');
  const handler = createRequestHandler({ dataFile });

  async function request(method, url, body = null) {
    const payload = body !== null ? JSON.stringify(body) : null;
    const req = Readable.from(payload ? [Buffer.from(payload, 'utf8')] : []);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost' };

    return new Promise((resolve, reject) => {
      const headers = {};
      let statusCode = 200;
      const chunks = [];

      const res = {
        setHeader(name, value) {
          headers[name.toLowerCase()] = value;
        },
        writeHead(code, extraHeaders = {}) {
          statusCode = code;
          for (const [k, v] of Object.entries(extraHeaders)) {
            headers[k.toLowerCase()] = v;
          }
        },
        end(chunk) {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          const raw = Buffer.concat(chunks).toString('utf8');
          const contentType = headers['content-type'] || '';
          resolve({
            status: statusCode,
            headers,
            text: raw,
            json: () => (contentType.includes('application/json') ? JSON.parse(raw) : null)
          });
        }
      };

      Promise.resolve(handler(req, res)).catch(reject);
    });
  }

  return {
    request,
    cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true })
  };
}

test('GET /api/health returns healthy status', async () => {
  const ctx = createTestContext();
  try {
    const res = await ctx.request('GET', '/api/health');
    assert.equal(res.status, 200);
    const body = res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'farmer-management-system');
  } finally {
    ctx.cleanup();
  }
});

test('GET / serves frontend index.html', async () => {
  const ctx = createTestContext();
  try {
    const res = await ctx.request('GET', '/');
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('AgriTrack'));
  } finally {
    ctx.cleanup();
  }
});

test('CRUD lifecycle for /api/farmers and /api/stats', async () => {
  const ctx = createTestContext();
  try {
    // 1. List initial seed farmers
    const initialRes = await ctx.request('GET', '/api/farmers');
    assert.equal(initialRes.status, 200);
    const initialData = initialRes.json();
    assert.equal(initialData.count, 3);

    // 2. Create a new farmer
    const createRes = await ctx.request('POST', '/api/farmers', {
      name: 'Sita Sharma',
      village: 'Jaipur, Rajasthan',
      phone: '+91 90000 11111',
      crop: 'Mustard',
      landAcres: 6.5,
      status: 'Active'
    });
    assert.equal(createRes.status, 201);
    const created = createRes.json();
    assert.ok(created.id.startsWith('frm-'));
    assert.equal(created.name, 'Sita Sharma');

    // 3. Update the farmer
    const updateRes = await ctx.request('PUT', `/api/farmers/${created.id}`, {
      status: 'Harvesting',
      landAcres: 7.25
    });
    assert.equal(updateRes.status, 200);
    const updated = updateRes.json();
    assert.equal(updated.status, 'Harvesting');
    assert.equal(updated.landAcres, 7.25);

    // 4. Verify stats updated
    const statsRes = await ctx.request('GET', '/api/stats');
    assert.equal(statsRes.status, 200);
    const stats = statsRes.json();
    assert.equal(stats.totalFarmers, 4);

    // 5. Delete the farmer
    const deleteRes = await ctx.request('DELETE', `/api/farmers/${created.id}`);
    assert.equal(deleteRes.status, 200);

    // 6. Verify 404 after delete
    const getDeletedRes = await ctx.request('GET', `/api/farmers/${created.id}`);
    assert.equal(getDeletedRes.status, 404);
  } finally {
    ctx.cleanup();
  }
});

test('POST /api/farmers validates required fields', async () => {
  const ctx = createTestContext();
  try {
    const res = await ctx.request('POST', '/api/farmers', { name: 'A', landAcres: -5 });
    assert.equal(res.status, 400);
    const body = res.json();
    assert.ok(body.error.includes('Name'));
  } finally {
    ctx.cleanup();
  }
});

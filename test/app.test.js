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

  async function request(method, url, body = null, token = '') {
    const payload = body !== null ? JSON.stringify(body) : null;
    const req = Readable.from(payload ? [Buffer.from(payload, 'utf8')] : []);
    req.method = method;
    req.url = url;
    req.headers = {
      host: 'localhost',
      ...(token ? { authorization: `Bearer ${token}` } : {})
    };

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

  async function loginDemo() {
    const res = await request('POST', '/api/auth/login', {
      email: 'admin@agritrack.local',
      password: 'farm123'
    });
    assert.equal(res.status, 200);
    return res.json().token;
  }

  return {
    request,
    loginDemo,
    cleanup: () => fs.rmSync(tempDir, { recursive: true, force: true })
  };
}

test('GET /api/health returns healthy status without auth', async () => {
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

test('GET / serves frontend index.html with login view', async () => {
  const ctx = createTestContext();
  try {
    const res = await ctx.request('GET', '/');
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('AgriTrack'));
    assert.ok(res.text.includes('Sign In to Farm Portal'));
  } finally {
    ctx.cleanup();
  }
});

test('Protected API routes reject unauthenticated requests and allow login/register', async () => {
  const ctx = createTestContext();
  try {
    const unauthRes = await ctx.request('GET', '/api/farmers');
    assert.equal(unauthRes.status, 401);

    const registerRes = await ctx.request('POST', '/api/auth/register', {
      name: 'Priya Verma',
      email: 'priya@agritrack.local',
      password: 'secret123'
    });
    assert.equal(registerRes.status, 201);
    const regBody = registerRes.json();
    assert.ok(regBody.token);
    assert.equal(regBody.user.email, 'priya@agritrack.local');

    const meRes = await ctx.request('GET', '/api/auth/me', null, regBody.token);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json().user.name, 'Priya Verma');
  } finally {
    ctx.cleanup();
  }
});

test('CRUD lifecycle for /api/farmers and /api/stats', async () => {
  const ctx = createTestContext();
  try {
    const token = await ctx.loginDemo();

    const initialRes = await ctx.request('GET', '/api/farmers', null, token);
    assert.equal(initialRes.status, 200);
    assert.equal(initialRes.json().count, 3);

    const createRes = await ctx.request(
      'POST',
      '/api/farmers',
      {
        name: 'Sita Sharma',
        village: 'Jaipur, Rajasthan',
        phone: '+91 90000 11111',
        crop: 'Mustard',
        landAcres: 6.5,
        status: 'Active'
      },
      token
    );
    assert.equal(createRes.status, 201);
    const created = createRes.json();

    const updateRes = await ctx.request(
      'PUT',
      `/api/farmers/${created.id}`,
      { status: 'Harvesting', landAcres: 7.25 },
      token
    );
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json().status, 'Harvesting');

    const statsRes = await ctx.request('GET', '/api/stats', null, token);
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.json().totalFarmers, 4);

    const deleteRes = await ctx.request('DELETE', `/api/farmers/${created.id}`, null, token);
    assert.equal(deleteRes.status, 200);

    const getDeletedRes = await ctx.request('GET', `/api/farmers/${created.id}`, null, token);
    assert.equal(getDeletedRes.status, 404);
  } finally {
    ctx.cleanup();
  }
});

test('Crop cycles and farm tasks endpoints work', async () => {
  const ctx = createTestContext();
  try {
    const token = await ctx.loginDemo();

    const cropRes = await ctx.request(
      'POST',
      '/api/crops',
      {
        cropName: 'Soybean',
        farmerName: 'Ramesh Patel',
        season: 'Kharif',
        irrigation: 'Sprinkler',
        expectedYieldTons: 3.4
      },
      token
    );
    assert.equal(cropRes.status, 201);
    const crop = cropRes.json();

    const stageRes = await ctx.request('PATCH', `/api/crops/${crop.id}`, { stage: 'Flowering' }, token);
    assert.equal(stageRes.status, 200);
    assert.equal(stageRes.json().stage, 'Flowering');

    const taskRes = await ctx.request(
      'POST',
      '/api/tasks',
      {
        title: 'Clean water filter',
        farmerName: 'Ramesh Patel',
        priority: 'High'
      },
      token
    );
    assert.equal(taskRes.status, 201);
    const task = taskRes.json();

    const toggleRes = await ctx.request('PATCH', `/api/tasks/${task.id}`, { completed: true }, token);
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.json().completed, true);
  } finally {
    ctx.cleanup();
  }
});

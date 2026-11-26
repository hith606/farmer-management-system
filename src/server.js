const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { FarmerStore } = require('./store');
const { AuthStore } = require('./auth');
const { FarmOperationsStore } = require('./farmStore');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 1024 * 1024) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

function serveStaticFile(res, publicDir, requestPath) {
  const safePath = path.normalize(requestPath === '/' ? '/index.html' : requestPath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(publicDir, safePath);

  if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    sendJson(res, 404, { error: 'Not found' });
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const content = fs.readFileSync(filePath);
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': content.length
  });
  res.end(content);
}

/**
 * Create the HTTP request handler for the Farmer Management System.
 */
function createRequestHandler(options = {}) {
  const dataFile = options.dataFile || process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'farmers.json');
  const dataDir = path.dirname(dataFile);
  const publicDir = options.publicDir || path.join(__dirname, '..', 'public');

  const store = new FarmerStore(dataFile);
  const auth = new AuthStore(path.join(dataDir, 'users.json'));
  const farmOps = new FarmOperationsStore(
    path.join(dataDir, 'crops.json'),
    path.join(dataDir, 'tasks.json')
  );

  return async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const method = req.method.toUpperCase();

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      // Public health endpoint for Nginx, Docker, and Jenkins
      if (pathname === '/api/health' && method === 'GET') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'farmer-management-system',
          timestamp: new Date().toISOString()
        });
        return;
      }

      // Auth endpoints
      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readRequestBody(req);
        sendJson(res, 200, auth.login(body));
        return;
      }

      if (pathname === '/api/auth/register' && method === 'POST') {
        const body = await readRequestBody(req);
        sendJson(res, 201, auth.register(body));
        return;
      }

      if (pathname === '/api/auth/logout' && method === 'POST') {
        auth.logout(extractBearerToken(req));
        sendJson(res, 200, { loggedOut: true });
        return;
      }

      if (pathname === '/api/auth/me' && method === 'GET') {
        const session = auth.getSession(extractBearerToken(req));
        if (!session) {
          sendJson(res, 401, { error: 'Authentication required' });
          return;
        }
        sendJson(res, 200, { user: session });
        return;
      }

      // Require authenticated session for protected API routes
      if (pathname.startsWith('/api/')) {
        const session = auth.getSession(extractBearerToken(req));
        if (!session) {
          sendJson(res, 401, { error: 'Authentication required. Please log in.' });
          return;
        }
      }

      if (pathname === '/api/stats' && method === 'GET') {
        const crops = farmOps.listCrops();
        const tasks = farmOps.listTasks();
        sendJson(res, 200, {
          ...store.stats(),
          activeCropCycles: crops.filter((c) => c.stage !== 'Harvested').length,
          pendingTasks: tasks.filter((t) => !t.completed).length
        });
        return;
      }

      if (pathname === '/api/farmers' && method === 'GET') {
        const farmers = store.list({
          search: url.searchParams.get('search') || '',
          crop: url.searchParams.get('crop') || '',
          status: url.searchParams.get('status') || ''
        });
        sendJson(res, 200, { farmers, count: farmers.length });
        return;
      }

      if (pathname === '/api/farmers' && method === 'POST') {
        const body = await readRequestBody(req);
        sendJson(res, 201, store.create(body));
        return;
      }

      const farmerMatch = pathname.match(/^\/api\/farmers\/([a-zA-Z0-9_-]+)$/);
      if (farmerMatch) {
        const id = farmerMatch[1];
        if (method === 'GET') {
          const farmer = store.getById(id);
          if (!farmer) return sendJson(res, 404, { error: 'Farmer not found' });
          return sendJson(res, 200, farmer);
        }
        if (method === 'PUT') {
          const body = await readRequestBody(req);
          const updated = store.update(id, body);
          if (!updated) return sendJson(res, 404, { error: 'Farmer not found' });
          return sendJson(res, 200, updated);
        }
        if (method === 'DELETE') {
          const deleted = store.remove(id);
          if (!deleted) return sendJson(res, 404, { error: 'Farmer not found' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      // Crop Cycles endpoints
      if (pathname === '/api/crops' && method === 'GET') {
        const crops = farmOps.listCrops();
        return sendJson(res, 200, { crops, count: crops.length });
      }
      if (pathname === '/api/crops' && method === 'POST') {
        const body = await readRequestBody(req);
        return sendJson(res, 201, farmOps.createCrop(body));
      }
      const cropMatch = pathname.match(/^\/api\/crops\/([a-zA-Z0-9_-]+)$/);
      if (cropMatch) {
        const id = cropMatch[1];
        if (method === 'PATCH' || method === 'PUT') {
          const body = await readRequestBody(req);
          const updated = farmOps.updateCrop(id, body);
          if (!updated) return sendJson(res, 404, { error: 'Crop cycle not found' });
          return sendJson(res, 200, updated);
        }
        if (method === 'DELETE') {
          const deleted = farmOps.removeCrop(id);
          if (!deleted) return sendJson(res, 404, { error: 'Crop cycle not found' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      // Farm Tasks endpoints
      if (pathname === '/api/tasks' && method === 'GET') {
        const tasks = farmOps.listTasks();
        return sendJson(res, 200, { tasks, count: tasks.length });
      }
      if (pathname === '/api/tasks' && method === 'POST') {
        const body = await readRequestBody(req);
        return sendJson(res, 201, farmOps.createTask(body));
      }
      const taskMatch = pathname.match(/^\/api\/tasks\/([a-zA-Z0-9_-]+)$/);
      if (taskMatch) {
        const id = taskMatch[1];
        if (method === 'PATCH' || method === 'PUT') {
          const body = await readRequestBody(req);
          const updated = farmOps.toggleTask(id, body.completed);
          if (!updated) return sendJson(res, 404, { error: 'Task not found' });
          return sendJson(res, 200, updated);
        }
        if (method === 'DELETE') {
          const deleted = farmOps.removeTask(id);
          if (!deleted) return sendJson(res, 404, { error: 'Task not found' });
          return sendJson(res, 200, { deleted: true, id });
        }
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API route not found' });
        return;
      }

      serveStaticFile(res, publicDir, pathname);
    } catch (err) {
      const status = err.statusCode || 500;
      sendJson(res, status, { error: err.message || 'Internal server error' });
    }
  };
}

/**
 * Create the Farmer Management HTTP server.
 */
function createAppServer(options = {}) {
  return http.createServer(createRequestHandler(options));
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Farmer Management System running on http://0.0.0.0:${port}`);
  });
}

module.exports = { createAppServer, createRequestHandler };

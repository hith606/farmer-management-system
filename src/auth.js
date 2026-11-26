const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

/**
 * File-backed user store and session manager for AgriTrack.
 */
class AuthStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.sessions = new Map();
    this.ensureStorage();
  }

  ensureStorage() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      const defaultUsers = [
        {
          id: 'usr-admin',
          name: 'Farm Manager',
          email: 'admin@agritrack.local',
          role: 'Admin',
          passwordHash: hashPassword('farm123'),
          createdAt: '2026-01-01T00:00:00.000Z'
        }
      ];
      fs.writeFileSync(this.filePath, JSON.stringify(defaultUsers, null, 2), 'utf8');
    }
  }

  readUsers() {
    this.ensureStorage();
    const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  }

  writeUsers(users) {
    fs.writeFileSync(this.filePath, JSON.stringify(users, null, 2), 'utf8');
  }

  sanitizeUser(user) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt
    };
  }

  register({ name, email, password, role = 'Manager' }) {
    if (typeof name !== 'string' || name.trim().length < 2) {
      throw Object.assign(new Error('Full name must be at least 2 characters.'), { statusCode: 400 });
    }
    if (typeof email !== 'string' || !email.includes('@') || email.trim().length < 5) {
      throw Object.assign(new Error('Valid email is required.'), { statusCode: 400 });
    }
    if (typeof password !== 'string' || password.length < 6) {
      throw Object.assign(new Error('Password must be at least 6 characters.'), { statusCode: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const users = this.readUsers();
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw Object.assign(new Error('An account with this email already exists.'), { statusCode: 409 });
    }

    const newUser = {
      id: `usr-${crypto.randomBytes(3).toString('hex')}`,
      name: name.trim(),
      email: normalizedEmail,
      role: role === 'Admin' ? 'Admin' : 'Manager',
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    this.writeUsers(users);
    const token = this.createSession(newUser);
    return { token, user: this.sanitizeUser(newUser) };
  }

  login({ email, password }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const users = this.readUsers();
    const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
      throw Object.assign(new Error('Invalid email or password.'), { statusCode: 401 });
    }
    const token = this.createSession(user);
    return { token, user: this.sanitizeUser(user) };
  }

  createSession(user) {
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: Date.now()
    });
    return token;
  }

  getSession(token) {
    if (!token) return null;
    return this.sessions.get(token) || null;
  }

  logout(token) {
    if (token) {
      this.sessions.delete(token);
    }
  }
}

module.exports = { AuthStore };

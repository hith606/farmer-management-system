const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SEED_CROPS = [
  {
    id: 'crp-101',
    cropName: 'Wheat (HD-2967)',
    farmerName: 'Ramesh Patel',
    season: 'Rabi',
    irrigation: 'Drip',
    expectedYieldTons: 4.8,
    stage: 'Growing',
    plantingDate: '2026-11-05'
  },
  {
    id: 'crp-102',
    cropName: 'Basmati Rice',
    farmerName: 'Lakshmi Devi',
    season: 'Kharif',
    irrigation: 'Canal',
    expectedYieldTons: 5.5,
    stage: 'Ready to Harvest',
    plantingDate: '2026-07-12'
  }
];

const SEED_TASKS = [
  {
    id: 'tsk-201',
    title: 'Inspect drip irrigation valves — North Plot',
    farmerName: 'Ramesh Patel',
    priority: 'High',
    dueDate: '2026-11-28',
    completed: false
  },
  {
    id: 'tsk-202',
    title: 'Schedule grain transport & storage',
    farmerName: 'Harpreet Singh',
    priority: 'Medium',
    dueDate: '2026-11-30',
    completed: false
  },
  {
    id: 'tsk-203',
    title: 'Soil pH & moisture sampling',
    farmerName: 'Lakshmi Devi',
    priority: 'Low',
    dueDate: '2026-11-25',
    completed: true
  }
];

/**
 * File-backed JSON store for crop cycles and farm tasks.
 */
class FarmOperationsStore {
  constructor(cropsFilePath, tasksFilePath) {
    this.cropsFilePath = cropsFilePath;
    this.tasksFilePath = tasksFilePath;
    this.ensureFile(this.cropsFilePath, SEED_CROPS);
    this.ensureFile(this.tasksFilePath, SEED_TASKS);
  }

  ensureFile(filePath, seed) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(seed, null, 2), 'utf8');
    }
  }

  readJson(filePath, seed) {
    this.ensureFile(filePath, seed);
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  }

  writeJson(filePath, items) {
    fs.writeFileSync(filePath, JSON.stringify(items, null, 2), 'utf8');
  }

  listCrops() {
    return this.readJson(this.cropsFilePath, SEED_CROPS);
  }

  createCrop(payload) {
    if (!payload.cropName || String(payload.cropName).trim().length < 2) {
      throw Object.assign(new Error('Crop name is required.'), { statusCode: 400 });
    }
    if (!payload.farmerName || String(payload.farmerName).trim().length < 2) {
      throw Object.assign(new Error('Farmer name is required.'), { statusCode: 400 });
    }
    const yieldTons = Number(payload.expectedYieldTons);
    if (!Number.isFinite(yieldTons) || yieldTons <= 0) {
      throw Object.assign(new Error('Expected yield (tons) must be positive.'), { statusCode: 400 });
    }

    const crops = this.listCrops();
    const crop = {
      id: `crp-${crypto.randomBytes(3).toString('hex')}`,
      cropName: String(payload.cropName).trim(),
      farmerName: String(payload.farmerName).trim(),
      season: payload.season || 'Kharif',
      irrigation: payload.irrigation || 'Drip',
      expectedYieldTons: Number(yieldTons.toFixed(2)),
      stage: payload.stage || 'Sowing',
      plantingDate: payload.plantingDate || new Date().toISOString().slice(0, 10)
    };
    crops.unshift(crop);
    this.writeJson(this.cropsFilePath, crops);
    return crop;
  }

  updateCrop(id, payload) {
    const crops = this.listCrops();
    const idx = crops.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    crops[idx] = {
      ...crops[idx],
      ...(payload.stage ? { stage: payload.stage } : {}),
      ...(payload.irrigation ? { irrigation: payload.irrigation } : {})
    };
    this.writeJson(this.cropsFilePath, crops);
    return crops[idx];
  }

  removeCrop(id) {
    const crops = this.listCrops();
    const filtered = crops.filter((c) => c.id !== id);
    if (filtered.length === crops.length) return false;
    this.writeJson(this.cropsFilePath, filtered);
    return true;
  }

  listTasks() {
    return this.readJson(this.tasksFilePath, SEED_TASKS);
  }

  createTask(payload) {
    if (!payload.title || String(payload.title).trim().length < 3) {
      throw Object.assign(new Error('Task title must be at least 3 characters.'), { statusCode: 400 });
    }
    const tasks = this.listTasks();
    const task = {
      id: `tsk-${crypto.randomBytes(3).toString('hex')}`,
      title: String(payload.title).trim(),
      farmerName: String(payload.farmerName || 'Unassigned').trim(),
      priority: payload.priority || 'Medium',
      dueDate: payload.dueDate || new Date().toISOString().slice(0, 10),
      completed: Boolean(payload.completed)
    };
    tasks.unshift(task);
    this.writeJson(this.tasksFilePath, tasks);
    return task;
  }

  toggleTask(id, completed) {
    const tasks = this.listTasks();
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    tasks[idx].completed = completed !== undefined ? Boolean(completed) : !tasks[idx].completed;
    this.writeJson(this.tasksFilePath, tasks);
    return tasks[idx];
  }

  removeTask(id) {
    const tasks = this.listTasks();
    const filtered = tasks.filter((t) => t.id !== id);
    if (filtered.length === tasks.length) return false;
    this.writeJson(this.tasksFilePath, filtered);
    return true;
  }
}

module.exports = { FarmOperationsStore };

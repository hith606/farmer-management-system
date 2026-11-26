const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const SEED_FARMERS = [
  {
    id: 'frm-1001',
    name: 'Ramesh Patel',
    village: 'Anand, Gujarat',
    phone: '+91 98765 43210',
    crop: 'Wheat',
    landAcres: 12.5,
    status: 'Active',
    createdAt: '2026-01-10T08:00:00.000Z'
  },
  {
    id: 'frm-1002',
    name: 'Lakshmi Devi',
    village: 'Guntur, Andhra Pradesh',
    phone: '+91 91234 56789',
    crop: 'Rice',
    landAcres: 8.0,
    status: 'Active',
    createdAt: '2026-01-12T09:30:00.000Z'
  },
  {
    id: 'frm-1003',
    name: 'Harpreet Singh',
    village: 'Ludhiana, Punjab',
    phone: '+91 99887 76655',
    crop: 'Corn',
    landAcres: 18.2,
    status: 'Harvesting',
    createdAt: '2026-01-15T11:15:00.000Z'
  }
];

const VALID_STATUSES = new Set(['Active', 'Harvesting', 'Inactive']);

/**
 * File-backed JSON store for farmer records.
 */
class FarmerStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.ensureStorage();
  }

  ensureStorage() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      this.writeAll(SEED_FARMERS);
    }
  }

  readAll() {
    this.ensureStorage();
    const raw = fs.readFileSync(this.filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }

  writeAll(farmers) {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.filePath, JSON.stringify(farmers, null, 2), 'utf8');
  }

  list({ search = '', crop = '', status = '' } = {}) {
    const q = search.trim().toLowerCase();
    const cropFilter = crop.trim().toLowerCase();
    const statusFilter = status.trim().toLowerCase();

    return this.readAll().filter((farmer) => {
      const matchesSearch =
        !q ||
        farmer.name.toLowerCase().includes(q) ||
        farmer.village.toLowerCase().includes(q) ||
        farmer.phone.toLowerCase().includes(q) ||
        farmer.crop.toLowerCase().includes(q);
      const matchesCrop = !cropFilter || farmer.crop.toLowerCase() === cropFilter;
      const matchesStatus = !statusFilter || farmer.status.toLowerCase() === statusFilter;
      return matchesSearch && matchesCrop && matchesStatus;
    });
  }

  getById(id) {
    return this.readAll().find((farmer) => farmer.id === id) || null;
  }

  validateInput(payload, partial = false) {
    const errors = [];
    if (!partial || payload.name !== undefined) {
      if (typeof payload.name !== 'string' || payload.name.trim().length < 2) {
        errors.push('Name must be at least 2 characters.');
      }
    }
    if (!partial || payload.village !== undefined) {
      if (typeof payload.village !== 'string' || payload.village.trim().length < 2) {
        errors.push('Village/Location is required.');
      }
    }
    if (!partial || payload.phone !== undefined) {
      if (typeof payload.phone !== 'string' || payload.phone.trim().length < 5) {
        errors.push('Phone number is required.');
      }
    }
    if (!partial || payload.crop !== undefined) {
      if (typeof payload.crop !== 'string' || payload.crop.trim().length < 2) {
        errors.push('Crop type is required.');
      }
    }
    if (!partial || payload.landAcres !== undefined) {
      const acres = Number(payload.landAcres);
      if (!Number.isFinite(acres) || acres <= 0) {
        errors.push('Land size (acres) must be a positive number.');
      }
    }
    if (payload.status !== undefined && !VALID_STATUSES.has(payload.status)) {
      errors.push('Status must be Active, Harvesting, or Inactive.');
    }
    return errors;
  }

  create(payload) {
    const errors = this.validateInput(payload, false);
    if (errors.length > 0) {
      const error = new Error(errors.join(' '));
      error.statusCode = 400;
      throw error;
    }

    const farmers = this.readAll();
    const newFarmer = {
      id: `frm-${crypto.randomBytes(3).toString('hex')}`,
      name: payload.name.trim(),
      village: payload.village.trim(),
      phone: payload.phone.trim(),
      crop: payload.crop.trim(),
      landAcres: Number(Number(payload.landAcres).toFixed(2)),
      status: payload.status || 'Active',
      createdAt: new Date().toISOString()
    };

    farmers.unshift(newFarmer);
    this.writeAll(farmers);
    return newFarmer;
  }

  update(id, payload) {
    const farmers = this.readAll();
    const index = farmers.findIndex((farmer) => farmer.id === id);
    if (index === -1) {
      return null;
    }

    const errors = this.validateInput(payload, true);
    if (errors.length > 0) {
      const error = new Error(errors.join(' '));
      error.statusCode = 400;
      throw error;
    }

    const current = farmers[index];
    const updated = {
      ...current,
      name: payload.name !== undefined ? payload.name.trim() : current.name,
      village: payload.village !== undefined ? payload.village.trim() : current.village,
      phone: payload.phone !== undefined ? payload.phone.trim() : current.phone,
      crop: payload.crop !== undefined ? payload.crop.trim() : current.crop,
      landAcres:
        payload.landAcres !== undefined
          ? Number(Number(payload.landAcres).toFixed(2))
          : current.landAcres,
      status: payload.status !== undefined ? payload.status : current.status,
      updatedAt: new Date().toISOString()
    };

    farmers[index] = updated;
    this.writeAll(farmers);
    return updated;
  }

  remove(id) {
    const farmers = this.readAll();
    const filtered = farmers.filter((farmer) => farmer.id !== id);
    if (filtered.length === farmers.length) {
      return false;
    }
    this.writeAll(filtered);
    return true;
  }

  stats() {
    const farmers = this.readAll();
    const totalAcres = farmers.reduce((sum, f) => sum + Number(f.landAcres || 0), 0);
    const activeCount = farmers.filter((f) => f.status === 'Active').length;
    const harvestingCount = farmers.filter((f) => f.status === 'Harvesting').length;
    const crops = [...new Set(farmers.map((f) => f.crop))];

    return {
      totalFarmers: farmers.length,
      totalAcres: Number(totalAcres.toFixed(2)),
      activeFarmers: activeCount,
      harvestingFarmers: harvestingCount,
      uniqueCrops: crops.length,
      crops
    };
  }
}

module.exports = { FarmerStore, SEED_FARMERS };

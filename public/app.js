const state = {
  farmers: [],
  editingId: null
};

const els = {
  healthBadge: document.getElementById('healthBadge'),
  statTotalFarmers: document.getElementById('statTotalFarmers'),
  statTotalAcres: document.getElementById('statTotalAcres'),
  statActiveFarmers: document.getElementById('statActiveFarmers'),
  statUniqueCrops: document.getElementById('statUniqueCrops'),
  searchInput: document.getElementById('searchInput'),
  cropFilter: document.getElementById('cropFilter'),
  statusFilter: document.getElementById('statusFilter'),
  farmersTableBody: document.getElementById('farmersTableBody'),
  openAddBtn: document.getElementById('openAddBtn'),
  farmerDialog: document.getElementById('farmerDialog'),
  farmerForm: document.getElementById('farmerForm'),
  dialogTitle: document.getElementById('dialogTitle'),
  closeDialogBtn: document.getElementById('closeDialogBtn'),
  cancelDialogBtn: document.getElementById('cancelDialogBtn'),
  farmerId: document.getElementById('farmerId'),
  nameInput: document.getElementById('nameInput'),
  villageInput: document.getElementById('villageInput'),
  phoneInput: document.getElementById('phoneInput'),
  cropInput: document.getElementById('cropInput'),
  landAcresInput: document.getElementById('landAcresInput'),
  statusInput: document.getElementById('statusInput'),
  formError: document.getElementById('formError'),
  toast: document.getElementById('toast')
};

let toastTimer = null;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2800);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

async function checkHealth() {
  try {
    await apiRequest('/api/health');
    els.healthBadge.textContent = 'API Online';
    els.healthBadge.className = 'badge badge-ok';
  } catch {
    els.healthBadge.textContent = 'API Offline';
    els.healthBadge.className = 'badge badge-error';
  }
}

async function loadStats() {
  const stats = await apiRequest('/api/stats');
  els.statTotalFarmers.textContent = stats.totalFarmers;
  els.statTotalAcres.textContent = `${stats.totalAcres} ac`;
  els.statActiveFarmers.textContent = stats.activeFarmers + stats.harvestingFarmers;
  els.statUniqueCrops.textContent = stats.uniqueCrops;

  const selectedCrop = els.cropFilter.value;
  els.cropFilter.innerHTML = '<option value="">All Crops</option>';
  stats.crops.sort().forEach((crop) => {
    const option = document.createElement('option');
    option.value = crop;
    option.textContent = crop;
    if (crop === selectedCrop) option.selected = true;
    els.cropFilter.appendChild(option);
  });
}

async function loadFarmers() {
  const params = new URLSearchParams();
  if (els.searchInput.value.trim()) params.set('search', els.searchInput.value.trim());
  if (els.cropFilter.value) params.set('crop', els.cropFilter.value);
  if (els.statusFilter.value) params.set('status', els.statusFilter.value);

  const query = params.toString();
  const data = await apiRequest(`/api/farmers${query ? `?${query}` : ''}`);
  state.farmers = data.farmers;
  renderFarmersTable();
}

function renderFarmersTable() {
  if (state.farmers.length === 0) {
    els.farmersTableBody.innerHTML =
      '<tr><td colspan="7" class="empty-state">No farmers match the current filters.</td></tr>';
    return;
  }

  els.farmersTableBody.innerHTML = state.farmers
    .map((farmer) => {
      const badgeClass = `badge-${farmer.status.toLowerCase()}`;
      return `
        <tr>
          <td><strong>${escapeHtml(farmer.name)}</strong></td>
          <td>${escapeHtml(farmer.village)}</td>
          <td>${escapeHtml(farmer.phone)}</td>
          <td>${escapeHtml(farmer.crop)}</td>
          <td>${Number(farmer.landAcres).toFixed(2)}</td>
          <td><span class="badge ${badgeClass}">${escapeHtml(farmer.status)}</span></td>
          <td class="actions-col">
            <button class="btn btn-secondary btn-sm" type="button" data-action="edit" data-id="${escapeHtml(farmer.id)}">Edit</button>
            <button class="btn btn-danger btn-sm" type="button" data-action="delete" data-id="${escapeHtml(farmer.id)}">Delete</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function openDialog(farmer = null) {
  els.formError.hidden = true;
  if (farmer) {
    state.editingId = farmer.id;
    els.dialogTitle.textContent = 'Edit Farmer';
    els.nameInput.value = farmer.name;
    els.villageInput.value = farmer.village;
    els.phoneInput.value = farmer.phone;
    els.cropInput.value = farmer.crop;
    els.landAcresInput.value = farmer.landAcres;
    els.statusInput.value = farmer.status;
  } else {
    state.editingId = null;
    els.dialogTitle.textContent = 'Register Farmer';
    els.farmerForm.reset();
    els.statusInput.value = 'Active';
  }
  els.farmerDialog.showModal();
}

function closeDialog() {
  els.farmerDialog.close();
}

async function refreshAll() {
  await Promise.all([loadStats(), loadFarmers()]);
}

els.openAddBtn.addEventListener('click', () => openDialog());
els.closeDialogBtn.addEventListener('click', closeDialog);
els.cancelDialogBtn.addEventListener('click', closeDialog);

els.farmerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.formError.hidden = true;

  const payload = {
    name: els.nameInput.value.trim(),
    village: els.villageInput.value.trim(),
    phone: els.phoneInput.value.trim(),
    crop: els.cropInput.value.trim(),
    landAcres: Number(els.landAcresInput.value),
    status: els.statusInput.value
  };

  try {
    if (state.editingId) {
      await apiRequest(`/api/farmers/${state.editingId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      showToast('Farmer updated successfully.');
    } else {
      await apiRequest('/api/farmers', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showToast('Farmer registered successfully.');
    }
    closeDialog();
    await refreshAll();
  } catch (err) {
    els.formError.textContent = err.message;
    els.formError.hidden = false;
  }
});

els.farmersTableBody.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const { action, id } = button.dataset;
  const farmer = state.farmers.find((item) => item.id === id);
  if (!farmer) return;

  if (action === 'edit') {
    openDialog(farmer);
  } else if (action === 'delete') {
    if (!window.confirm(`Remove ${farmer.name} from the registry?`)) return;
    try {
      await apiRequest(`/api/farmers/${id}`, { method: 'DELETE' });
      showToast('Farmer removed.');
      await refreshAll();
    } catch (err) {
      showToast(err.message);
    }
  }
});

els.searchInput.addEventListener('input', loadFarmers);
els.cropFilter.addEventListener('change', loadFarmers);
els.statusFilter.addEventListener('change', loadFarmers);

(async function init() {
  await checkHealth();
  await refreshAll();
})();

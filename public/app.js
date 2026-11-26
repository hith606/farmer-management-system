const TOKEN_KEY = 'agritrack_token';
const CROP_STAGES = ['Sowing', 'Growing', 'Flowering', 'Ready to Harvest', 'Harvested'];

const state = {
  token: localStorage.getItem(TOKEN_KEY) || '',
  user: null,
  authMode: 'login',
  activeTab: 'farmers',
  farmers: [],
  crops: [],
  tasks: [],
  editingId: null
};

const els = {
  authView: document.getElementById('authView'),
  appView: document.getElementById('appView'),
  loginModeBtn: document.getElementById('loginModeBtn'),
  registerModeBtn: document.getElementById('registerModeBtn'),
  authForm: document.getElementById('authForm'),
  authNameGroup: document.getElementById('authNameGroup'),
  authNameInput: document.getElementById('authNameInput'),
  authEmailInput: document.getElementById('authEmailInput'),
  authPasswordInput: document.getElementById('authPasswordInput'),
  authError: document.getElementById('authError'),
  authSubmitBtn: document.getElementById('authSubmitBtn'),
  healthBadge: document.getElementById('healthBadge'),
  userBadge: document.getElementById('userBadge'),
  logoutBtn: document.getElementById('logoutBtn'),
  statTotalFarmers: document.getElementById('statTotalFarmers'),
  statTotalAcres: document.getElementById('statTotalAcres'),
  statCropCycles: document.getElementById('statCropCycles'),
  statPendingTasks: document.getElementById('statPendingTasks'),
  statUniqueCrops: document.getElementById('statUniqueCrops'),
  navTabs: document.querySelectorAll('.nav-tab'),
  tabFarmers: document.getElementById('tabFarmers'),
  tabCrops: document.getElementById('tabCrops'),
  tabTasks: document.getElementById('tabTasks'),
  searchInput: document.getElementById('searchInput'),
  cropFilter: document.getElementById('cropFilter'),
  statusFilter: document.getElementById('statusFilter'),
  exportCsvBtn: document.getElementById('exportCsvBtn'),
  farmersTableBody: document.getElementById('farmersTableBody'),
  cropsTableBody: document.getElementById('cropsTableBody'),
  tasksTableBody: document.getElementById('tasksTableBody'),
  openAddBtn: document.getElementById('openAddBtn'),
  farmerDialog: document.getElementById('farmerDialog'),
  farmerForm: document.getElementById('farmerForm'),
  dialogTitle: document.getElementById('dialogTitle'),
  closeDialogBtn: document.getElementById('closeDialogBtn'),
  cancelDialogBtn: document.getElementById('cancelDialogBtn'),
  nameInput: document.getElementById('nameInput'),
  villageInput: document.getElementById('villageInput'),
  phoneInput: document.getElementById('phoneInput'),
  cropInput: document.getElementById('cropInput'),
  landAcresInput: document.getElementById('landAcresInput'),
  statusInput: document.getElementById('statusInput'),
  formError: document.getElementById('formError'),
  openCropBtn: document.getElementById('openCropBtn'),
  cropDialog: document.getElementById('cropDialog'),
  cropForm: document.getElementById('cropForm'),
  closeCropBtn: document.getElementById('closeCropBtn'),
  cancelCropBtn: document.getElementById('cancelCropBtn'),
  cropNameInput: document.getElementById('cropNameInput'),
  cropFarmerInput: document.getElementById('cropFarmerInput'),
  cropSeasonInput: document.getElementById('cropSeasonInput'),
  cropIrrigationInput: document.getElementById('cropIrrigationInput'),
  cropYieldInput: document.getElementById('cropYieldInput'),
  cropDateInput: document.getElementById('cropDateInput'),
  cropError: document.getElementById('cropError'),
  openTaskBtn: document.getElementById('openTaskBtn'),
  taskDialog: document.getElementById('taskDialog'),
  taskForm: document.getElementById('taskForm'),
  closeTaskBtn: document.getElementById('closeTaskBtn'),
  cancelTaskBtn: document.getElementById('cancelTaskBtn'),
  taskTitleInput: document.getElementById('taskTitleInput'),
  taskFarmerInput: document.getElementById('taskFarmerInput'),
  taskPriorityInput: document.getElementById('taskPriorityInput'),
  taskDueInput: document.getElementById('taskDueInput'),
  taskError: document.getElementById('taskError'),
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
  const headers = {
    'Content-Type': 'application/json',
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    ...(options.headers || {})
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth/')) {
      setUnauthenticated();
    }
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function setAuthMode(mode) {
  state.authMode = mode;
  els.authError.hidden = true;
  const isRegister = mode === 'register';
  els.loginModeBtn.classList.toggle('active', !isRegister);
  els.registerModeBtn.classList.toggle('active', isRegister);
  els.authNameGroup.hidden = !isRegister;
  els.authNameInput.required = isRegister;
  els.authSubmitBtn.textContent = isRegister ? 'Create Farm Manager Account' : 'Sign In to Farm Portal';
  if (isRegister) {
    els.authEmailInput.value = '';
    els.authPasswordInput.value = '';
  } else {
    els.authEmailInput.value = 'admin@agritrack.local';
    els.authPasswordInput.value = 'farm123';
  }
}

function setAuthenticated(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem(TOKEN_KEY, token);
  els.userBadge.textContent = `${user.name} (${user.role})`;
  els.authView.hidden = true;
  els.appView.hidden = false;
}

function setUnauthenticated() {
  state.token = '';
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
  els.appView.hidden = true;
  els.authView.hidden = false;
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
  els.statCropCycles.textContent = stats.activeCropCycles ?? 0;
  els.statPendingTasks.textContent = stats.pendingTasks ?? 0;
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

async function loadCrops() {
  const data = await apiRequest('/api/crops');
  state.crops = data.crops;
  renderCropsTable();
}

async function loadTasks() {
  const data = await apiRequest('/api/tasks');
  state.tasks = data.tasks;
  renderTasksTable();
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

function renderCropsTable() {
  if (state.crops.length === 0) {
    els.cropsTableBody.innerHTML =
      '<tr><td colspan="8" class="empty-state">No crop cycles recorded yet.</td></tr>';
    return;
  }

  els.cropsTableBody.innerHTML = state.crops
    .map((crop) => {
      const options = CROP_STAGES.map(
        (stage) => `<option value="${stage}" ${crop.stage === stage ? 'selected' : ''}>${stage}</option>`
      ).join('');
      return `
        <tr>
          <td><strong>${escapeHtml(crop.cropName)}</strong></td>
          <td>${escapeHtml(crop.farmerName)}</td>
          <td>${escapeHtml(crop.season)}</td>
          <td>${escapeHtml(crop.irrigation)}</td>
          <td>${Number(crop.expectedYieldTons).toFixed(1)} tons</td>
          <td>${escapeHtml(crop.plantingDate)}</td>
          <td>
            <select class="stage-select" data-crop-stage="${escapeHtml(crop.id)}" aria-label="Growth stage">
              ${options}
            </select>
          </td>
          <td class="actions-col">
            <button class="btn btn-danger btn-sm" type="button" data-delete-crop="${escapeHtml(crop.id)}">Remove</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function renderTasksTable() {
  if (state.tasks.length === 0) {
    els.tasksTableBody.innerHTML =
      '<tr><td colspan="6" class="empty-state">No farm tasks scheduled.</td></tr>';
    return;
  }

  els.tasksTableBody.innerHTML = state.tasks
    .map((task) => {
      const priorityClass = `badge-${task.priority.toLowerCase()}`;
      return `
        <tr>
          <td>
            <input type="checkbox" ${task.completed ? 'checked' : ''} data-toggle-task="${escapeHtml(task.id)}" aria-label="Mark task completed" />
          </td>
          <td class="${task.completed ? 'task-done' : ''}"><strong>${escapeHtml(task.title)}</strong></td>
          <td>${escapeHtml(task.farmerName)}</td>
          <td><span class="badge ${priorityClass}">${escapeHtml(task.priority)}</span></td>
          <td>${escapeHtml(task.dueDate)}</td>
          <td class="actions-col">
            <button class="btn btn-danger btn-sm" type="button" data-delete-task="${escapeHtml(task.id)}">Delete</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function switchTab(tab) {
  state.activeTab = tab;
  els.navTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.tab === tab));
  els.tabFarmers.hidden = tab !== 'farmers';
  els.tabCrops.hidden = tab !== 'crops';
  els.tabTasks.hidden = tab !== 'tasks';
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

function exportFarmersCsv() {
  const headers = ['ID', 'Name', 'Village', 'Phone', 'Crop', 'LandAcres', 'Status'];
  const rows = state.farmers.map((f) =>
    [f.id, f.name, f.village, f.phone, f.crop, f.landAcres, f.status]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'farmers-export.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Exported farmers-export.csv');
}

async function refreshAll() {
  await Promise.all([loadStats(), loadFarmers(), loadCrops(), loadTasks()]);
}

// Auth events
els.loginModeBtn.addEventListener('click', () => setAuthMode('login'));
els.registerModeBtn.addEventListener('click', () => setAuthMode('register'));

els.authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.authError.hidden = true;
  try {
    const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const payload = {
      email: els.authEmailInput.value.trim(),
      password: els.authPasswordInput.value
    };
    if (state.authMode === 'register') {
      payload.name = els.authNameInput.value.trim();
    }
    const result = await apiRequest(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setAuthenticated(result.token, result.user);
    showToast(`Welcome, ${result.user.name}!`);
    await checkHealth();
    await refreshAll();
  } catch (err) {
    els.authError.textContent = err.message;
    els.authError.hidden = false;
  }
});

els.logoutBtn.addEventListener('click', async () => {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout errors
  }
  setUnauthenticated();
  showToast('Signed out.');
});

// Tab navigation
els.navTabs.forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Farmers events
els.openAddBtn.addEventListener('click', () => openDialog());
els.closeDialogBtn.addEventListener('click', () => els.farmerDialog.close());
els.cancelDialogBtn.addEventListener('click', () => els.farmerDialog.close());
els.exportCsvBtn.addEventListener('click', exportFarmersCsv);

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
    els.farmerDialog.close();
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

// Crop Cycles events
els.openCropBtn.addEventListener('click', () => {
  els.cropError.hidden = true;
  els.cropForm.reset();
  els.cropDateInput.value = new Date().toISOString().slice(0, 10);
  els.cropDialog.showModal();
});
els.closeCropBtn.addEventListener('click', () => els.cropDialog.close());
els.cancelCropBtn.addEventListener('click', () => els.cropDialog.close());

els.cropForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.cropError.hidden = true;
  try {
    await apiRequest('/api/crops', {
      method: 'POST',
      body: JSON.stringify({
        cropName: els.cropNameInput.value.trim(),
        farmerName: els.cropFarmerInput.value.trim(),
        season: els.cropSeasonInput.value,
        irrigation: els.cropIrrigationInput.value,
        expectedYieldTons: Number(els.cropYieldInput.value),
        plantingDate: els.cropDateInput.value
      })
    });
    els.cropDialog.close();
    showToast('Crop cycle added.');
    await refreshAll();
  } catch (err) {
    els.cropError.textContent = err.message;
    els.cropError.hidden = false;
  }
});

els.cropsTableBody.addEventListener('change', async (event) => {
  const select = event.target.closest('select[data-crop-stage]');
  if (!select) return;
  try {
    await apiRequest(`/api/crops/${select.dataset.cropStage}`, {
      method: 'PATCH',
      body: JSON.stringify({ stage: select.value })
    });
    showToast('Crop stage updated.');
    await loadStats();
  } catch (err) {
    showToast(err.message);
  }
});

els.cropsTableBody.addEventListener('click', async (event) => {
  const btn = event.target.closest('button[data-delete-crop]');
  if (!btn) return;
  try {
    await apiRequest(`/api/crops/${btn.dataset.deleteCrop}`, { method: 'DELETE' });
    showToast('Crop cycle removed.');
    await refreshAll();
  } catch (err) {
    showToast(err.message);
  }
});

// Farm Tasks events
els.openTaskBtn.addEventListener('click', () => {
  els.taskError.hidden = true;
  els.taskForm.reset();
  els.taskDueInput.value = new Date().toISOString().slice(0, 10);
  els.taskDialog.showModal();
});
els.closeTaskBtn.addEventListener('click', () => els.taskDialog.close());
els.cancelTaskBtn.addEventListener('click', () => els.taskDialog.close());

els.taskForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  els.taskError.hidden = true;
  try {
    await apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: els.taskTitleInput.value.trim(),
        farmerName: els.taskFarmerInput.value.trim(),
        priority: els.taskPriorityInput.value,
        dueDate: els.taskDueInput.value
      })
    });
    els.taskDialog.close();
    showToast('Farm task added.');
    await refreshAll();
  } catch (err) {
    els.taskError.textContent = err.message;
    els.taskError.hidden = false;
  }
});

els.tasksTableBody.addEventListener('change', async (event) => {
  const checkbox = event.target.closest('input[data-toggle-task]');
  if (!checkbox) return;
  try {
    await apiRequest(`/api/tasks/${checkbox.dataset.toggleTask}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: checkbox.checked })
    });
    await refreshAll();
  } catch (err) {
    showToast(err.message);
  }
});

els.tasksTableBody.addEventListener('click', async (event) => {
  const btn = event.target.closest('button[data-delete-task]');
  if (!btn) return;
  try {
    await apiRequest(`/api/tasks/${btn.dataset.deleteTask}`, { method: 'DELETE' });
    showToast('Task deleted.');
    await refreshAll();
  } catch (err) {
    showToast(err.message);
  }
});

(async function init() {
  if (!state.token) {
    setUnauthenticated();
    return;
  }
  try {
    const me = await apiRequest('/api/auth/me');
    setAuthenticated(state.token, me.user);
    await checkHealth();
    await refreshAll();
  } catch {
    setUnauthenticated();
  }
})();

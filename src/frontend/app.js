/**
 * CTU Integrated Operations Management System
 * Frontend Application - Mobile First PWA
 */

// ============================================================================
// CONFIGURATION
// ============================================================================

const CONFIG = {
  API_BASE: '/api',
  STORAGE_KEYS: {
    TOKEN: 'ctu_ops_token',
    REFRESH_TOKEN: 'ctu_ops_refresh_token',
    USER: 'ctu_ops_user',
  },
  PAGES: [
    'dashboard', 'units', 'assets', 'pctgl', 'inventory', 'material-requests',
    'personnel', 'hsse', 'ppe', 'maintenance', 'fuel', 'documents',
    'reports', 'settings', 'profile'
  ]
};

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

const state = {
  user: null,
  token: null,
  currentPage: 'dashboard',
  sidebarOpen: false,
  notifications: [],
  unreadCount: 0,
  docFilter: 'all',
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

function $(selector, context = document) {
  return context.querySelector(selector);
}

function $$(selector, context = document) {
  return Array.from(context.querySelectorAll(selector));
}

function createElement(html) {
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

function formatDate(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function formatDateTime(dateString) {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatNumber(num) {
  if (num === null || num === undefined) return '-';
  return new Intl.NumberFormat('id-ID').format(num);
}

// ============================================================================
// API CLIENT
// ============================================================================

class ApiClient {
  constructor() {
    this.baseUrl = CONFIG.API_BASE;
    this.token = null;
  }

  setToken(token) {
    this.token = token;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const config = {
      ...options,
      headers,
    };

    if (options.body && typeof options.body === 'object') {
      config.body = JSON.stringify(options.body);
    }

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `HTTP ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error(`API Error (${endpoint}):`, error);
      throw error;
    }
  }

  get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  }

  post(endpoint, body) {
    return this.request(endpoint, { method: 'POST', body });
  }

  put(endpoint, body) {
    return this.request(endpoint, { method: 'PUT', body });
  }

  delete(endpoint) {
    return this.request(endpoint, { method: 'DELETE' });
  }
}

const api = new ApiClient();

// ============================================================================
// AUTHENTICATION
// ============================================================================

async function initAuth() {
  const token = localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN);
  const userStr = localStorage.getItem(CONFIG.STORAGE_KEYS.USER);

  if (token && userStr) {
    state.token = token;
    state.user = JSON.parse(userStr);
    api.setToken(token);
    return true;
  }
  return false;
}

async function login(username, password) {
  try {
    const response = await api.post('/auth/login', { username, password });
    const { access_token, refresh_token, user } = response.data;

    state.token = access_token;
    state.user = user;
    api.setToken(access_token);

    localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN, access_token);
    localStorage.setItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN, refresh_token);
    localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));

    return { success: true, user };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function logout() {
  state.token = null;
  state.user = null;
  api.setToken(null);

  localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN);
  localStorage.removeItem(CONFIG.STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);

  showScreen('login-screen');
  $('#username').value = '';
  $('#password').value = '';
}

function hasPermission(permission) {
  if (!state.user) return false;
  if (state.user.role_name === 'Super Admin') return true;
  return state.user.permissions?.includes(permission) || false;
}

function hasAnyPermission(permissions) {
  if (!state.user) return false;
  if (state.user.role_name === 'Super Admin') return true;
  return permissions.some(p => state.user.permissions?.includes(p));
}

function hasRole(roles) {
  if (!state.user) return false;
  if (state.user.role_name === 'Super Admin') return true;
  return roles.includes(state.user.role_name);
}

// ============================================================================
// SCREEN MANAGEMENT
// ============================================================================

function showScreen(screenId) {
  $$('.screen').forEach(screen => screen.classList.remove('active'));
  const screen = $(`#${screenId}`);
  if (screen) screen.classList.add('active');
}

function navigateTo(page) {
  if (!CONFIG.PAGES.includes(page)) return;

  // Update nav items
  $$('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });

  // Update page content
  $$('.page').forEach(p => p.classList.remove('active'));
  const pageEl = $(`#page-${page}`);
  if (pageEl) pageEl.classList.add('active');

  // Update title
  const navItem = $(`.nav-item[data-page="${page}"]`);
  $('#page-title').textContent = navItem ? navItem.textContent.trim() : page;

  state.currentPage = page;

  // Close sidebar on mobile
  closeSidebar();

  // Load page data
  loadPage(page);
}

function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebar-overlay').classList.remove('visible');
  state.sidebarOpen = false;
}

function toggleSidebar() {
  state.sidebarOpen = !state.sidebarOpen;
  $('#sidebar').classList.toggle('open', state.sidebarOpen);
  $('#sidebar-overlay').classList.toggle('visible', state.sidebarOpen);
}

// ============================================================================
// PAGE LOADERS
// ============================================================================

async function loadPage(page) {
  const pageEl = $(`#page-${page}`);
  if (!pageEl) return;

  // Show loading skeleton
  pageEl.innerHTML = '<div class="skeleton" style="height: 200px;"></div>';

  try {
    switch (page) {
      case 'dashboard':
        await loadDashboard();
        break;
      case 'units':
        await loadUnits();
        break;
      case 'assets':
        await loadAssets();
        break;
      case 'inventory':
        await loadInventory();
        break;
      case 'material-requests':
        await loadMaterialRequests();
        break;
      case 'personnel':
        await loadPersonnel();
        break;
      case 'hsse':
        await loadHSSE();
        break;
      case 'ppe':
        await loadPPE();
        break;
      case 'maintenance':
        await loadMaintenance();
        break;
      case 'fuel':
        await loadFuel();
        break;
      case 'documents':
        await loadDocuments();
        break;
      case 'reports':
        await loadReports();
        break;
      case 'settings':
        await loadSettings();
        break;
      case 'profile':
        await loadProfile();
        break;
      default:
        pageEl.innerHTML = '<div class="empty-state"><p>Halaman dalam pengembangan</p></div>';
    }
  } catch (error) {
    console.error(`Error loading ${page}:`, error);
    pageEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        </div>
        <h3 class="empty-state-title">Gagal Memuat</h3>
        <p class="empty-state-description">${error.message}</p>
        <button class="btn btn-primary" onclick="loadPage('${page}')">Coba Lagi</button>
      </div>
    `;
  }
}

// ============================================================================
// DASHBOARD
// ============================================================================

async function loadDashboard() {
  try {
    const response = await api.get('/dashboard/overview');
    const data = response.data;

    const pageEl = $('#page-dashboard');
    pageEl.innerHTML = `
      <div class="dashboard">
        <!-- Stats Grid -->
        <div class="stats-grid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: var(--space-4); margin-bottom: var(--space-6);">
          <div class="stat-card">
            <div class="stat-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                <path d="M8 21h8"></path>
                <path d="M12 17v4"></path>
              </svg>
            </div>
            <div class="stat-content">
              <div class="stat-label">Total Unit</div>
              <div class="stat-value">${data.units || 0}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon" style="background: rgba(46,204,113,0.1); color: var(--color-success);">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <path d="M12 6v6l4 2"></path>
              </svg>
            </div>
            <div class="stat-content">
              <div class="stat-label">Total Aset</div>
              <div class="stat-value">${data.assets || 0}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon" style="background: rgba(243,156,18,0.1); color: var(--color-warning);">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
            </div>
            <div class="stat-content">
              <div class="stat-label">Maintenance Pending</div>
              <div class="stat-value">${data.pending_maintenance || 0}</div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon" style="background: rgba(231,76,60,0.1); color: var(--color-danger);">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
            </div>
            <div class="stat-content">
              <div class="stat-label">Maintenance Overdue</div>
              <div class="stat-value">${data.overdue_maintenance || 0}</div>
            </div>
          </div>
        </div>

        <!-- Quick Actions -->
        <div class="card" style="margin-bottom: var(--space-4);">
          <div class="card-header">
            <h3 class="card-title">Aksi Cepat</h3>
          </div>
          <div class="card-body" style="padding: var(--space-3);">
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--space-3);">
              <button class="btn btn-secondary" style="padding: var(--space-4); text-align: center;" onclick="navigateTo('material-requests')">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: var(--space-2);">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                </svg>
                <div style="font-weight: 500;">Material Request</div>
              </button>
              <button class="btn btn-secondary" style="padding: var(--space-4); text-align: center;" onclick="navigateTo('inventory')">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: var(--space-2);">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                  <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                </svg>
                <div style="font-weight: 500;">Inventaris</div>
              </button>
              <button class="btn btn-secondary" style="padding: var(--space-4); text-align: center;" onclick="navigateTo('maintenance')">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: var(--space-2);">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                </svg>
                <div style="font-weight: 500;">Maintenance</div>
              </button>
              <button class="btn btn-secondary" style="padding: var(--space-4); text-align: center;" onclick="navigateTo('hsse')">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-bottom: var(--space-2);">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
                <div style="font-weight: 500;">HSSE Report</div>
              </button>
            </div>
          </div>
        </div>

        <!-- Recent Activities -->
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Aktivitas Terbaru</h3>
          </div>
          <div class="card-body">
            ${renderActivityList(data.recent_activities || [])}
          </div>
        </div>
      </div>
    `;
  } catch (error) {
    console.error('Dashboard load error:', error);
  }
}

function renderActivityList(activities) {
  if (!activities.length) {
    return '<div class="empty-state" style="padding: var(--space-6);"><p>Belum ada aktivitas</p></div>';
  }

  return `
    <div class="table-container">
      <table class="table">
        <thead>
          <tr>
            <th>Aksi</th>
            <th>Modul</th>
            <th>User</th>
            <th>Waktu</th>
          </tr>
        </thead>
        <tbody>
          ${activities.slice(0, 10).map(a => `
            <tr>
              <td><span class="badge badge-primary">${a.action_type || 'N/A'}</span></td>
              <td>${a.module || '-'}</td>
              <td>${a.performed_by || '-'}</td>
              <td>${formatDateTime(a.timestamp)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ============================================================================
// UNITS
// ============================================================================

async function loadUnits() {
  try {
    const response = await api.get('/units');
    const units = response.data || [];

    const pageEl = $('#page-units');
    pageEl.innerHTML = `
      <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4); flex-wrap: wrap; gap: var(--space-3);">
        <h2 style="font-size: var(--text-xl); font-weight: 600;">Manajemen Unit</h2>
        ${hasPermission('unit:add') ? `
          <button class="btn btn-primary" onclick="openUnitModal()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Tambah Unit
          </button>
        ` : ''}
      </div>

      <div class="card">
        <div class="card-body" style="padding: 0;">
          ${units.length ? `
            <div class="table-container">
              <table class="table">
                <thead>
                  <tr>
                    <th>Kode Unit</th>
                    <th>Nama Unit</th>
                    <th>Tipe</th>
                    <th>Lokasi</th>
                    <th>Status</th>
                    ${hasAnyPermission(['unit:edit', 'unit:delete']) ? '<th>Aksi</th>' : ''}
                  </tr>
                </thead>
                <tbody>
                  ${units.map(u => `
                    <tr>
                      <td><strong>${u.unit_code}</strong></td>
                      <td>${u.unit_name}</td>
                      <td>${u.unit_type || '-'}</td>
                      <td>${u.location_name || '-'}</td>
                      <td><span class="badge ${getStatusBadgeClass(u.operational_status)}">${getStatusLabel(u.operational_status)}</span></td>
                      ${hasAnyPermission(['unit:edit', 'unit:delete']) ? `
                        <td>
                          <div class="actions">
                            ${hasPermission('unit:edit') ? `<button class="action-btn" onclick="editUnit('${u.id}')" title="Edit"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg></button>` : ''}
                            ${hasPermission('unit:delete') ? `<button class="action-btn danger" onclick="deleteUnit('${u.id}')" title="Hapus"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>` : ''}
                          </div>
                        </td>
                      ` : ''}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `
            <div class="empty-state">
              <div class="empty-state-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                  <path d="M8 21h8"></path>
                  <path d="M12 17v4"></path>
                </svg>
              </div>
              <h3 class="empty-state-title">Belum Ada Unit</h3>
              <p class="empty-state-description">Tambahkan unit baru untuk memulai</p>
              ${hasPermission('unit:add') ? '<button class="btn btn-primary" onclick="openUnitModal()">Tambah Unit</button>' : ''}
            </div>
          `}
        </div>
      </div>
    `;
  } catch (error) {
    console.error('Load units error:', error);
  }
}

function getStatusBadgeClass(status) {
  const map = {
    'operational': 'badge-success',
    'standby': 'badge-info',
    'maintenance': 'badge-warning',
    'non_operational': 'badge-danger',
    'decommissioned': 'badge-gray',
    'available': 'badge-success',
    'in_use': 'badge-info',
    'inspection': 'badge-warning',
    'retired': 'badge-gray',
    'pending': 'badge-warning',
    'approved': 'badge-success',
    'rejected': 'badge-danger',
    'issued': 'badge-info',
    'completed': 'badge-primary',
    'open': 'badge-warning',
    'in_progress': 'badge-info',
    'closed': 'badge-success'
  };
  return map[status] || 'badge-gray';
}

function getStatusLabel(status) {
  const map = {
    'operational': 'Operasional',
    'standby': 'Standby',
    'maintenance': 'Maintenance',
    'non_operational': 'Tidak Operasional',
    'decommissioned': 'Didekomisi',
    'available': 'Tersedia',
    'in_use': 'Digunakan',
    'inspection': 'Inspeksi',
    'retired': 'Pensiun',
    'pending': 'Pending',
    'approved': 'Disetujui',
    'rejected': 'Ditolak',
    'issued': 'Di-issue',
    'completed': 'Selesai',
    'open': 'Terbuka',
    'in_progress': 'Proses',
    'closed': 'Ditutup'
  };
  return map[status] || status;
}

// ============================================================================
// UNIT MODAL FUNCTIONS
// ============================================================================

function openUnitModal(unit = null) {
  const isEdit = unit !== null;
  const title = isEdit ? 'Edit Unit' : 'Tambah Unit';

  showModal(`
    <form id="unit-form" class="form">
      <input type="hidden" name="id" value="${unit?.id || ''}">
      <div class="form-row">
        <div class="form-group">
          <label for="unit_code">Kode Unit <span class="required">*</span></label>
          <input type="text" id="unit_code" name="unit_code" value="${unit?.unit_code || ''}" ${isEdit ? 'readonly' : ''} required placeholder="Contoh: CTU-001">
        </div>
        <div class="form-group">
          <label for="unit_name">Nama Unit <span class="required">*</span></label>
          <input type="text" id="unit_name" name="unit_name" value="${unit?.unit_name || ''}" required placeholder="Contoh: CTU Unit 1">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="unit_type">Tipe Unit</label>
          <select id="unit_type" name="unit_type">
            <option value="">Pilih Tipe</option>
            <option value="ctu_unit" ${unit?.unit_type === 'ctu_unit' ? 'selected' : ''}>CTU Unit</option>
            <option value="pump" ${unit?.unit_type === 'pump' ? 'selected' : ''}>Pompa</option>
            <option value="generator" ${unit?.unit_type === 'generator' ? 'selected' : ''}>Generator</option>
            <option value="blender" ${unit?.unit_type === 'blender' ? 'selected' : ''}>Blender</option>
            <option value="crane" ${unit?.unit_type === 'crane' ? 'selected' : ''}>Crane</option>
            <option value="tractor" ${unit?.unit_type === 'tractor' ? 'selected' : ''}>Tractor</option>
            <option value="trailer" ${unit?.unit_type === 'trailer' ? 'selected' : ''}>Trailer</option>
          </select>
        </div>
        <div class="form-group">
          <label for="location_id">Lokasi</label>
          <select id="location_id" name="location_id">
            <option value="">Pilih Lokasi</option>
            <option value="loc_main_yard" ${unit?.location_id === 'loc_main_yard' ? 'selected' : ''}>Main Operational Yard</option>
            <option value="loc_wh_central" ${unit?.location_id === 'loc_wh_central' ? 'selected' : ''}>Central Warehouse</option>
            <option value="loc_office" ${unit?.location_id === 'loc_office' ? 'selected' : ''}>Main Office</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label for="description">Deskripsi</label>
        <textarea id="description" name="description" rows="3" placeholder="Deskripsi unit...">${unit?.description || ''}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="operational_status">Status Operasional</label>
          <select id="operational_status" name="operational_status">
            <option value="operational" ${unit?.operational_status === 'operational' ? 'selected' : ''}>Operasional</option>
            <option value="standby" ${unit?.operational_status === 'standby' ? 'selected' : ''}>Standby</option>
            <option value="maintenance" ${unit?.operational_status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
            <option value="non_operational" ${unit?.operational_status === 'non_operational' ? 'selected' : ''}>Tidak Operasional</option>
            <option value="decommissioned" ${unit?.operational_status === 'decommissioned' ? 'selected' : ''}>Didekomisi</option>
          </select>
        </div>
        <div class="form-group">
          <label for="active_indicator">Aktif</label>
          <select id="active_indicator" name="active_indicator">
            <option value="1" ${unit?.active_indicator !== 0 ? 'selected' : ''}>Ya</option>
            <option value="0" ${unit?.active_indicator === 0 ? 'selected' : ''}>Tidak</option>
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Tambah Unit'}</button>
      </div>
    </form>
  `, title);

  // Add form submit handler
  $('#unit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());
    data.active_indicator = parseInt(data.active_indicator);

    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan...';

    try {
      if (isEdit) {
        await api.put(`/units/${unit.id}`, data);
        showToast('Unit berhasil diperbarui', 'success');
      } else {
        await api.post('/units', data);
        showToast('Unit berhasil ditambahkan', 'success');
      }
      closeModal();
      await loadUnits();
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = isEdit ? 'Simpan Perubahan' : 'Tambah Unit';
    }
  });
}

async function editUnit(id) {
  try {
    const response = await api.get(`/units/${id}`);
    if (response.data) {
      openUnitModal(response.data);
    }
  } catch (error) {
    showToast('Gagal memuat data unit: ' + error.message, 'error');
  }
}

async function deleteUnit(id) {
  if (!confirm('Yakin ingin menghapus unit ini?')) return;

  try {
    await api.delete(`/units/${id}`);
    showToast('Unit berhasil dihapus', 'success');
    await loadUnits();
  } catch (error) {
    showToast('Gagal menghapus unit: ' + error.message, 'error');
  }
}

// ============================================================================
// PLACEHOLDER PAGE LOADERS
// ============================================================================

async function loadAssets() {
  $('#page-assets').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Manajemen Aset</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Aset</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadPCTGL() {
  $('#page-pctgl').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">PCTGL String Management</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul PCTGL</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadInventory() {
  $('#page-inventory').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Inventaris & Gudang</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Inventaris</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadMaterialRequests() {
  $('#page-material-requests').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Material Request</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Material Request</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadPersonnel() {
  $('#page-personnel').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Personnel</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Personnel</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadHSSE() {
  $('#page-hsse').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">HSSE Management</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul HSSE</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadPPE() {
  $('#page-ppe').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">PPE Management</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul PPE</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadMaintenance() {
  $('#page-maintenance').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Maintenance</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Maintenance</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadFuel() {
  $('#page-fuel').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Fuel Management</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Fuel</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadDocuments() {
  $('#page-documents').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4); flex-wrap: wrap; gap: var(--space-3);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Dokumen</h2>
      <div style="display: flex; gap: var(--space-2); flex-wrap: wrap;">
        <button class="btn btn-primary" onclick="openUploadModal('pdf')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
            <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
          </svg>
          Upload PDF
        </button>
        <button class="btn btn-secondary" onclick="openUploadModal('image')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <polyline points="21 15 16 10 5 21"></polyline>
          </svg>
          Upload Gambar
        </button>
      </div>
    </div>

    <div class="card" style="margin-bottom: var(--space-4);">
      <div class="card-header">
        <h3 class="card-title">Filter Kategori</h3>
      </div>
      <div class="card-body" style="padding: var(--space-3);">
        <div style="display: flex; gap: var(--space-2); flex-wrap: wrap;">
          <button class="btn btn-sm ${state.docFilter === 'all' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('all')">Semua</button>
          <button class="btn btn-sm ${state.docFilter === 'inventory' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('inventory')">Inventory</button>
          <button class="btn btn-sm ${state.docFilter === 'hsse' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('hsse')">HSSE</button>
          <button class="btn btn-sm ${state.docFilter === 'material_request' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('material_request')">Request Barang</button>
          <button class="btn btn-sm ${state.docFilter === 'pctgl' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('pctgl')">PCTGL</button>
          <button class="btn btn-sm ${state.docFilter === 'operation_ctu' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('operation_ctu')">Operation CTU</button>
          <button class="btn btn-sm ${state.docFilter === 'sop' ? 'btn-primary' : 'btn-secondary'}" onclick="filterDocuments('sop')">SOP CTU</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-body" style="padding: 0;">
        <div id="documents-list" style="padding: var(--space-4);">
          <div class="skeleton" style="height: 200px;"></div>
        </div>
      </div>
    </div>
  `;

  // Initialize filter state
  state.docFilter = state.docFilter || 'all';
  await loadDocumentsList();
}

async function loadReports() {
  $('#page-reports').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Laporan & Analitik</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Modul Laporan</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadSettings() {
  $('#page-settings').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Pengaturan</h2>
    </div>
    <div class="card"><div class="card-body">
      <div class="empty-state"><h3 class="empty-state-title">Pengaturan Sistem</h3><p class="empty-state-description">Dalam pengembangan</p></div>
    </div></div>
  `;
}

async function loadProfile() {
  $('#page-profile').innerHTML = `
    <div class="page-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4);">
      <h2 style="font-size: var(--text-xl); font-weight: 600;">Profil Saya</h2>
    </div>
    <div class="card"><div class="card-body">
      <div style="display: flex; align-items: center; gap: var(--space-4);">
        <div class="avatar" style="width: 80px; height: 80px; font-size: var(--text-2xl);">${state.user?.full_name?.charAt(0) || 'U'}</div>
        <div>
          <h3 style="font-size: var(--text-lg); font-weight: 600;">${state.user?.full_name || 'User'}</h3>
          <p style="color: var(--text-muted);">${state.user?.username}</p>
          <span class="badge badge-primary">${state.user?.role_name || 'User'}</span>
        </div>
      </div>
    </div></div>
  `;
}

// ============================================================================
// MODALS & TOASTS
// ============================================================================

// ============================================================================
// DOCUMENT UPLOAD & FILTER FUNCTIONS
// ============================================================================

async function loadDocumentsList() {
  try {
    const response = await api.get('/documents');
    const documents = response.data || [];

    // Filter by category if not 'all'
    const filtered = state.docFilter === 'all'
      ? documents
      : documents.filter(d => {
          const bucketId = d.b2_bucket_id;
          const isBucket1 = bucketId === 'cloudflare-inventory';
          const isBucket2 = bucketId === 'cloudflare-ctu-pctgl';

          switch (state.docFilter) {
            case 'inventory':
            case 'hsse':
            case 'material_request':
              return isBucket1;
            case 'pctgl':
            case 'operation_ctu':
            case 'sop':
              return isBucket2;
            default:
              return true;
          }
        });

    const listEl = $('#documents-list');
    if (!listEl) return;

    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
            </svg>
          </div>
          <h3 class="empty-state-title">Belum Ada Dokumen</h3>
          <p class="empty-state-description">${state.docFilter === 'all' ? 'Upload dokumen pertama Anda' : `Tidak ada dokumen di kategori ${state.docFilter}`}</p>
          <button class="btn btn-primary" onclick="openUploadModal('pdf')">Upload PDF</button>
        </div>
      `;
      return;
    }

    listEl.innerHTML = `
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>Nama File</th>
              <th>Kategori</th>
              <th>Tipe</th>
              <th>Ukuran</th>
              <th>Bucket</th>
              <th>Diunggah</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(doc => `
              <tr>
                <td><strong>${doc.title || doc.file_name || '-'}</strong></td>
                <td>${doc.category_name || '-'}</td>
                <td>${doc.document_type || doc.content_type || '-'}</td>
                <td>${formatNumber(doc.file_size)} bytes</td>
                <td>
                  <span class="badge ${doc.b2_bucket_id === 'cloudflare-ctu-pctgl' ? 'badge-info' : 'badge-success'}">
                    ${doc.b2_bucket_id === 'cloudflare-ctu-pctgl' ? 'PCTGL/SOP' : 'Inventory/HSSE'}
                  </span>
                </td>
                <td>${formatDateTime(doc.uploaded_at || doc.created_at)}</td>
                <td>
                  <div class="actions">
                    <button class="action-btn" onclick="downloadDocument('${doc.id}')" title="Unduh">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                    </button>
                    <button class="action-btn danger" onclick="deleteDocument('${doc.id}')" title="Hapus">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (error) {
    console.error('Load documents error:', error);
    const listEl = $('#documents-list');
    if (listEl) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-state-title">Gagal Memuat</h3>
          <p class="empty-state-description">${error.message}</p>
          <button class="btn btn-primary" onclick="loadDocumentsList()">Coba Lagi</button>
        </div>
      `;
    }
  }
}

function filterDocuments(category) {
  state.docFilter = category;
  loadDocumentsList();

  // Update button states
  $$('.card-body .btn-sm').forEach(btn => {
    const cat = btn.getAttribute('onclick')?.match(/filterDocuments\('(.+)'\)/)?.[1];
    if (cat === category) {
      btn.classList.remove('btn-secondary');
      btn.classList.add('btn-primary');
    } else {
      btn.classList.remove('btn-primary');
      btn.classList.add('btn-secondary');
    }
  });
}

function openUploadModal(type) {
  const isPdf = type === 'pdf';
  const title = isPdf ? 'Upload PDF' : 'Upload Gambar';

  const categories = [
    { value: 'inventory', label: 'Inventory', bucket: 'Bucket 1 (Inventory/HSSE/Request Barang)' },
    { value: 'hsse', label: 'HSSE', bucket: 'Bucket 1 (Inventory/HSSE/Request Barang)' },
    { value: 'material_request', label: 'Request Barang', bucket: 'Bucket 1 (Inventory/HSSE/Request Barang)' },
    { value: 'pctgl', label: 'PCTGL', bucket: 'Bucket 2 (Operation CTU/Utilisasi PCTGL/SOP CTU)' },
    { value: 'operation_ctu', label: 'Operation CTU', bucket: 'Bucket 2 (Operation CTU/Utilisasi PCTGL/SOP CTU)' },
    { value: 'sop', label: 'SOP CTU', bucket: 'Bucket 2 (Operation CTU/Utilisasi PCTGL/SOP CTU)' },
  ];

  showModal(`
    <form id="upload-form" class="form" enctype="multipart/form-data">
      <div class="form-group">
        <label for="upload-title">Judul Dokumen <span class="required">*</span></label>
        <input type="text" id="upload-title" name="title" required placeholder="Contoh: SOP Pemeliharaan Unit CTU">
      </div>

      <div class="form-group">
        <label for="upload-category">Kategori <span class="required">*</span></label>
        <select id="upload-category" name="category" required>
          <option value="">Pilih Kategori</option>
          ${categories.map(c => `<option value="${c.value}">${c.label} → ${c.bucket}</option>`).join('')}
        </select>
        <small style="color: var(--text-muted); display: block; margin-top: var(--space-1);">
          File akan disimpan ke: <strong id="bucket-info">${categories[0].bucket}</strong>
        </small>
      </div>

      <div class="form-group">
        <label for="upload-file">File <span class="required">*</span></label>
        <input type="file" id="upload-file" name="file" required accept="${isPdf ? 'application/pdf' : 'image/*'}">
        <small style="color: var(--text-muted); display: block; margin-top: var(--space-1);">
          ${isPdf ? 'Maksimal 25MB, hanya PDF' : 'Maksimal 10MB, hanya gambar (JPG, PNG, dll)'}
        </small>
      </div>

      <div class="form-group">
        <label for="upload-linked">Link ke (Opsional)</label>
        <div class="form-row" style="gap: var(--space-2);">
          <select id="upload-linked-type" name="linked_to_type">
            <option value="">Tidak ditautkan</option>
            <option value="unit">Unit</option>
            <option value="asset">Aset</option>
            <option value="personnel">Personnel</option>
            <option value="maintenance">Maintenance</option>
            <option value="material_request">Material Request</option>
            <option value="incident">Incident</option>
          </select>
          <input type="text" id="upload-linked-id" name="linked_to_id" placeholder="ID Record" style="flex: 1;">
        </div>
      </div>

      <div class="form-group">
        <label for="upload-notes">Catatan</label>
        <textarea id="upload-notes" name="notes" rows="2" placeholder="Catatan tambahan..."></textarea>
      </div>

      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" onclick="closeModal()">Batal</button>
        <button type="submit" class="btn btn-primary">${isPdf ? 'Upload PDF' : 'Upload Gambar'}</button>
      </div>
    </form>
  `, title);

  // Update bucket info when category changes
  $('#upload-category').addEventListener('change', (e) => {
    const cat = categories.find(c => c.value === e.target.value);
    if (cat) {
      $('#bucket-info').textContent = cat.bucket;
    }
  });

  // Handle form submit
  $('#upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = new FormData(e.target);
    const file = formData.get('file');
    const title = formData.get('title');
    const category = formData.get('category');
    const linkedType = formData.get('linked_to_type');
    const linkedId = formData.get('linked_to_id');
    const notes = formData.get('notes');

    if (!file || file.size === 0) {
      showToast('Pilih file terlebih dahulu', 'error');
      return;
    }

    const submitBtn = e.target.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Mengunggah...';

    try {
      // Convert file to base64
      const fileBase64 = await fileToBase64(file);

      const response = await api.post('/storage/upload/' + (category === 'pdf' || file.type === 'application/pdf' ? 'pdf' : 'image'), {
        file: {
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
          file_content: fileBase64
        }
      });

      // Create document record
      const docResponse = await api.post('/documents', {
        title: title,
        category_id: null, // Could map category to document_categories
        file_object_id: response.data.id,
        document_type: category,
        linked_to_type: linkedType || null,
        linked_to_id: linkedId || null,
        uploaded_by: state.user.id,
        notes: notes
      });

      showToast(`${isPdf ? 'PDF' : 'Gambar'} berhasil diunggah`, 'success');
      closeModal();
      await loadDocumentsList();
    } catch (error) {
      showToast('Gagal mengunggah: ' + error.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = isPdf ? 'Upload PDF' : 'Upload Gambar';
    }
  });
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result.split(',')[1]); // Remove data:type;base64, prefix
    reader.onerror = reject;
  });
}

async function downloadDocument(id) {
  try {
    const response = await api.get(`/documents/download/${id}`);
    if (response.download_url) {
      window.open(response.download_url, '_blank');
    }
  } catch (error) {
    showToast('Gagal mengunduh: ' + error.message, 'error');
  }
}

async function deleteDocument(id) {
  if (!confirm('Yakin ingin menghapus dokumen ini?')) return;

  try {
    await api.delete(`/documents/${id}`);
    showToast('Dokumen berhasil dihapus', 'success');
    await loadDocumentsList();
  } catch (error) {
    showToast('Gagal menghapus: ' + error.message, 'error');
  }
}

// ============================================================================
// MODALS & TOASTS
// ============================================================================

function showToast(message, type = 'info', duration = 4000) {
  const container = $('#toast-container');
  const toast = createElement(`
    <div class="toast ${type}">
      <div class="toast-icon">
        ${getToastIcon(type)}
      </div>
      <span class="toast-message">${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>
    </div>
  `);
  container.appendChild(toast);

  setTimeout(() => {
    if (toast.parentElement) toast.remove();
  }, duration);
}

function getToastIcon(type) {
  const icons = {
    success: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>',
    error: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
    warning: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
    info: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
  };
  return icons[type] || icons.info;
}

function showModal(content, title = '') {
  const container = $('#modal-container');
  container.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <h3 class="modal-title">${title}</h3>
        <button class="modal-close" onclick="closeModal()">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="modal-body">${content}</div>
    </div>
  `;
  container.classList.add('open');
}

function closeModal() {
  $('#modal-container').classList.remove('open');
}

// ============================================================================
// EVENT LISTENERS
// ============================================================================

function initEventListeners() {
  // Login form
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#username').value.trim();
    const password = $('#password').value;

    const submitBtn = $('#login-form button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses...';

    const result = await login(username, password);

    if (result.success) {
      showToast('Login berhasil', 'success');
      initApp();
    } else {
      $('#login-error').textContent = result.message || 'Login gagal';
      $('#login-error').classList.remove('hidden');
      showToast(result.message || 'Login gagal', 'error');
    }

    submitBtn.disabled = false;
    submitBtn.textContent = 'Masuk';
  });

  // Logout
  $('#logout-btn').addEventListener('click', (e) => {
    e.preventDefault();
    logout();
  });

  // Menu toggle
  $('#menu-toggle').addEventListener('click', toggleSidebar);
  $('#sidebar-overlay').addEventListener('click', closeSidebar);

  // Navigation
  $$('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.dataset.page;
      if (page) navigateTo(page);
    });
  });

  // User dropdown
  $('#user-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    $('#user-dropdown').classList.toggle('hidden');
  });

  document.addEventListener('click', () => {
    $('#user-dropdown').classList.add('hidden');
  });

  // Profile dropdown items
  $$('.dropdown-item[data-page]').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      $('#user-dropdown').classList.add('hidden');
      navigateTo(item.dataset.page);
    });
  });
}

// ============================================================================
// INITIALIZATION
// ============================================================================

async function initApp() {
  // Update user info in header
  if (state.user) {
    $('#user-name').textContent = state.user.full_name;
    $('#user-role').textContent = state.user.role_name;
    $('#user-avatar').textContent = state.user.full_name.charAt(0).toUpperCase();
  }

  // Show main screen
  showScreen('main-screen');

  // Load default page
  navigateTo('dashboard');
}

async function main() {
  initEventListeners();

  const authenticated = await initAuth();
  if (authenticated) {
    await initApp();
  } else {
    showScreen('login-screen');
  }
}

// Start app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}

// Service Worker Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
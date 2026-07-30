// ============================================================
// ApexAsset — Core API & UI Utilities v2
// ============================================================

let API_BASE_URL = window.location.origin + '/property-management';
if (window.location.protocol === 'file:' || window.location.origin === 'null') {
    API_BASE_URL = 'http://localhost/property-management';
}

const API = {
    request: async (endpoint, options = {}) => {
        try {
            const url = endpoint.startsWith('http')
                ? endpoint
                : API_BASE_URL + (endpoint.startsWith('/') ? endpoint : '/' + endpoint);
            options.credentials = 'include';
            const response = await fetch(url, options);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('API Error:', error);
            return { status: 'error', message: 'Network error. Please try again.' };
        }
    },

    post: async (endpoint, data) => {
        const fd = new FormData();
        for (const k in data) fd.append(k, data[k] ?? '');
        return API.request(endpoint, { method: 'POST', body: fd });
    },

    get: async (endpoint) => API.request(endpoint, { method: 'GET', cache: 'no-store' }),

    checkAuth: async () => API.get('/api/auth_check.php'),
    logout:    async () => API.get('/api/auth_logout.php'),

    // Landlord API shortcuts
    landlord: {
        get: (action, params = {}) => {
            const qs = new URLSearchParams({ action, ...params }).toString();
            return API.get(`/api/landlord_api.php?${qs}`);
        },
        post: (action, data = {}) => API.post('/api/landlord_api.php', { action, ...data }),
    },
    // Tenant API shortcuts
    tenant: {
        get: (action, params = {}) => {
            const qs = new URLSearchParams({ action, ...params }).toString();
            return API.get(`/api/tenant_api.php?${qs}`);
        },
        post: (action, data = {}) => API.post('/api/tenant_api.php', { action, ...data }),
    },
    // Service API shortcuts
    service: {
        get: (action, params = {}) => {
            const qs = new URLSearchParams({ action, ...params }).toString();
            return API.get(`/api/service_api.php?${qs}`);
        },
        post: (action, data = {}) => API.post('/api/service_api.php', { action, ...data }),
    },
    // Messages
    messages: {
        getContacts:  ()         => API.get('/api/messages_api.php?action=get_contacts'),
        getMessages:  (other_id) => API.get(`/api/messages_api.php?action=get_messages&other_id=${other_id}`),
        send:         (data)     => API.post('/api/messages_api.php', { action: 'send_message', ...data }),
        unreadCount:  ()         => API.get('/api/messages_api.php?action=get_unread_count'),
    }
};

// ============================================================
// Auth Guard — call at top of every protected page
// ============================================================
async function requireAuth(expectedRole) {
    const auth = await API.checkAuth();
    if (!auth.authenticated) {
        window.location.href = '../login.html';
        return null;
    }
    if (expectedRole && auth.user.role !== expectedRole) {
        const redirects = {
            admin:    '../pages/admin_dashboard.html',
            landlord: '../pages/overview.html',
            tenant:   '../pages/tenant_dashboard.html',
            service:  '../pages/service_dashboard.html',
        };
        window.location.href = redirects[auth.user.role] || '../login.html';
        return null;
    }
    return auth.user;
}

// ============================================================
// Toast Notifications
// ============================================================
const UI = {
    showToast: (message, type = 'info', duration = 5000) => {
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        const icons = { success:'ph-check-circle', error:'ph-x-circle', warning:'ph-warning', info:'ph-info' };
        const icon = icons[type] || 'ph-info';
        toast.innerHTML = `
            <div class="toast-icon"><i class="ph-fill ${icon}"></i></div>
            <div class="toast-content">
                <div class="toast-title">${type.charAt(0).toUpperCase()+type.slice(1)}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" onclick="this.parentElement.remove()"><i class="ph ph-x"></i></button>
        `;
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            if (document.body.contains(toast)) {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300);
            }
        }, duration);
    },

    setLoading: (btn, loading, originalText = null) => {
        if (!btn) return;
        if (loading) {
            btn._originalText = btn.innerHTML;
            btn.innerHTML = '<i class="ph ph-spinner" style="animation:spin 1s linear infinite"></i> Processing...';
            btn.disabled = true;
        } else {
            btn.innerHTML = originalText || btn._originalText || 'Submit';
            btn.disabled = false;
        }
    },

    formatCurrency: (amount, currency = 'USD') => {
        return new Intl.NumberFormat('en-US', { style:'currency', currency }).format(amount || 0);
    },

    formatDate: (dateStr) => {
        if (!dateStr) return '—';
        return new Date(dateStr).toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
    },

    timeAgo: (dateStr) => {
        if (!dateStr) return '';
        const diff = Date.now() - new Date(dateStr).getTime();
        const m = Math.floor(diff/60000);
        if (m < 1) return 'Just now';
        if (m < 60) return `${m}m ago`;
        const h = Math.floor(m/60);
        if (h < 24) return `${h}h ago`;
        const d = Math.floor(h/24);
        return `${d}d ago`;
    },

    statusBadge: (status) => {
        const map = {
            active:'success', occupied:'success', paid:'success', completed:'success', excellent:'success', good:'success',
            vacant:'info', pending:'warning', approved:'info', in_progress:'info',
            maintenance:'warning', fair:'warning', overdue:'danger',
            inactive:'secondary', rejected:'danger', terminated:'danger', poor:'danger', sold:'secondary',
            expired:'secondary',
        };
        const cls = map[status?.toLowerCase()] || 'secondary';
        return `<span class="badge badge-${cls}">${status||'—'}</span>`;
    },

    priorityBadge: (priority) => {
        const map = { urgent:'danger', high:'warning', medium:'info', low:'secondary' };
        const cls = map[priority?.toLowerCase()] || 'secondary';
        return `<span class="badge badge-${cls}">${priority||'—'}</span>`;
    },

    emptyState: (colspan, message = 'No records found') => `
        <tr><td colspan="${colspan}" class="empty-state">
            <i class="ph ph-folder-open"></i>
            <p>${message}</p>
        </td></tr>
    `,
};

// Modal utilities
window.openModal  = (id) => { const m = document.getElementById(id); if(m) m.classList.add('active'); };
window.closeModal = (id) => { const m = document.getElementById(id); if(m) m.classList.remove('active'); };

// Close modal on backdrop click
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) e.target.classList.remove('active');
});

// Legacy compat
function showMessage(elementId, message, type = 'error') { UI.showToast(message, type); }

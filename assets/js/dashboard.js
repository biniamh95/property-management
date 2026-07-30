// ============================================================
// ApexAsset — Shared Dashboard Shell v2
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    initSidebar();
    initThemeToggle();
    initActiveNavLink();
    initSearchBar();
    initLogout();
    loadUserHeader();
    loadNotifications();
    pollUnreadMessages();
    // Refresh notification badge every 60 seconds
    setInterval(refreshNotificationBadge, 60000);
});

// ── Sidebar ──────────────────────────────────────────────────
function initSidebar() {
    const btn     = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    if (!btn || !sidebar) return;
    btn.addEventListener('click', () => sidebar.classList.toggle('mobile-open'));
    document.addEventListener('click', (e) => {
        if (window.innerWidth <= 768 && !sidebar.contains(e.target) && !btn.contains(e.target))
            sidebar.classList.remove('mobile-open');
    });
}

// ── Active Nav ────────────────────────────────────────────────
function initActiveNavLink() {
    const page = window.location.pathname.split('/').pop().replace('.html','');
    document.querySelectorAll('.menu-item.nav-item').forEach(a => {
        const href = a.getAttribute('href')?.replace('.html','').split('/').pop();
        if (href === page) a.classList.add('active');
    });
}

// ── Theme Toggle ──────────────────────────────────────────────
function initThemeToggle() {
    const btn  = document.getElementById('themeToggle');
    const icon = btn?.querySelector('i');
    const saved = localStorage.getItem('apex_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeIcon(icon, saved);
    if (btn) {
        btn.addEventListener('click', () => {
            const cur = document.documentElement.getAttribute('data-theme');
            const next = cur === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('apex_theme', next);
            updateThemeIcon(icon, next);
        });
    }
}
function updateThemeIcon(icon, theme) {
    if (!icon) return;
    icon.className = theme === 'dark' ? 'ph ph-sun' : 'ph ph-moon';
}

// ── User Header ───────────────────────────────────────────────
async function loadUserHeader() {
    const auth = await API.checkAuth();
    if (!auth.authenticated) return;
    const nameEl = document.getElementById('userNameDisplay');
    const roleEl = document.querySelector('.user-info .user-role');
    if (nameEl) nameEl.textContent = auth.user.name;
    if (roleEl) roleEl.textContent = auth.user.role.charAt(0).toUpperCase() + auth.user.role.slice(1);
}

// ── Logout ────────────────────────────────────────────────────
function initLogout() {
    const btn = document.getElementById('logoutBtn');
    if (!btn) return;
    btn.addEventListener('click', async (e) => {
        e.preventDefault();
        await API.logout();
        window.location.href = '../login.html';
    });
}

// ── Notifications (Real) ─────────────────────────────────────
async function loadNotifications() {
    const bell = document.getElementById('notifBtn');
    if (!bell) return;

    // Create/inject panel
    let panel = document.getElementById('notificationPanel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'notificationPanel';
        panel.className = 'notification-panel';
        document.body.appendChild(panel);
    }

    // Determine which API to use based on role stored in session (checked dynamically)
    const auth = await API.checkAuth();
    if (!auth.authenticated) return;

    const role = auth.user.role;
    let res;
    if (role === 'landlord') res = await API.landlord.get('get_notifications');
    else if (role === 'tenant') res = await API.tenant.get('get_notifications');
    else if (role === 'service') res = await API.service.get('get_notifications');
    else return;

    const notifications = res.data || [];
    const unread = res.unread_count || 0;

    // Update badge
    const badge = bell.querySelector('.badge');
    if (badge) {
        badge.textContent = unread > 0 ? (unread > 9 ? '9+' : unread) : '';
        badge.style.display = unread > 0 ? 'flex' : 'none';
    }

    // Render panel
    const typeIcons = { payment:'ph-money', maintenance:'ph-wrench', lease:'ph-file-text', message:'ph-chat-circle-text', system:'ph-bell', alert:'ph-warning' };
    const typeColors = { payment:'var(--accent-success)', maintenance:'var(--accent-warning)', lease:'var(--accent-primary)', message:'var(--accent-info)', alert:'var(--accent-danger)', system:'var(--text-muted)' };

    panel.innerHTML = `
        <div class="notif-header">
            <h3>Notifications <span style="font-size:0.75rem;font-weight:400;color:var(--text-muted)">${unread} unread</span></h3>
            <button id="closeNotifBtn" class="icon-btn"><i class="ph ph-x"></i></button>
        </div>
        <div class="notif-body">
            ${notifications.length === 0 ? '<p style="padding:1.5rem;text-align:center;color:var(--text-muted)">No notifications</p>' :
            notifications.slice(0,15).map(n => `
                <div class="notif-item ${!n.is_read?'unread':''}">
                    <div class="notif-icon" style="color:${typeColors[n.type]||'var(--text-muted)'}">
                        <i class="ph ${typeIcons[n.type]||'ph-bell'}"></i>
                    </div>
                    <div class="notif-content">
                        <p class="notif-title">${n.title}</p>
                        <p class="notif-text">${n.message}</p>
                        <span class="notif-time">${UI.timeAgo(n.created_at)}</span>
                    </div>
                </div>
            `).join('')}
        </div>
        <div class="notif-footer">
            <a href="#" id="markAllReadBtn">Mark all as read</a>
        </div>
    `;

    // Toggle
    bell.addEventListener('click', () => panel.classList.toggle('open'));
    document.getElementById('closeNotifBtn')?.addEventListener('click', () => panel.classList.remove('open'));
    document.getElementById('markAllReadBtn')?.addEventListener('click', async (e) => {
        e.preventDefault();
        if (role === 'landlord') await API.landlord.post('mark_notifications_read');
        else if (role === 'tenant') await API.tenant.post('mark_notifications_read');
        else if (role === 'service') await API.service.post('mark_notifications_read');
        if (badge) { badge.textContent = ''; badge.style.display = 'none'; }
        panel.querySelectorAll('.notif-item.unread').forEach(el => el.classList.remove('unread'));
    });
}

// ── Messages unread badge ─────────────────────────────────────
async function pollUnreadMessages() {
    const msgBtn = document.querySelector('.icon-btn .ph-chat-circle-text')?.closest('button');
    if (!msgBtn) return;
    const res = await API.messages.unreadCount();
    if (res.count > 0) {
        let b = msgBtn.querySelector('.badge');
        if (!b) { b = document.createElement('span'); b.className = 'badge'; msgBtn.appendChild(b); }
        b.textContent = res.count > 9 ? '9+' : res.count;
        b.style.display = 'flex';
    }
}

// ── Search Bar ────────────────────────────────────────────────
function initSearchBar() {
    const input = document.querySelector('.search-bar input');
    if (!input) return;
    input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const q = input.value.trim();
        if (!q) return;
        // Global search within current page tables
        let found = 0;
        document.querySelectorAll('tbody tr').forEach(row => {
            const text = row.textContent.toLowerCase();
            const match = text.includes(q.toLowerCase());
            row.style.display = match ? '' : 'none';
            if (match) found++;
        });
        if (found > 0) {
            UI.showToast(`Found ${found} matching record${found!==1?'s':''}`, 'success', 3000);
        } else {
            // Restore and show no-results message
            document.querySelectorAll('tbody tr').forEach(r => r.style.display = '');
            UI.showToast('No records match "' + q + '"', 'warning', 3000);
        }
        input.value = '';
    });
}

// ── Notification Badge Refresh (every 60s) ───────────────────
async function refreshNotificationBadge() {
    const auth = await API.checkAuth();
    if (!auth.authenticated) return;
    const role = auth.user.role;
    let res;
    try {
        if (role === 'landlord')     res = await API.landlord.get('get_notifications');
        else if (role === 'tenant')  res = await API.tenant.get('get_notifications');
        else if (role === 'service') res = await API.service.get('get_notifications');
        else return;
    } catch (e) { return; }

    const unread = res.unread_count || 0;
    const bell   = document.getElementById('notifBtn');
    const badge  = bell?.querySelector('.badge');
    if (badge) {
        badge.textContent    = unread > 9 ? '9+' : (unread > 0 ? unread : '');
        badge.style.display  = unread > 0 ? 'flex' : 'none';
    }
}

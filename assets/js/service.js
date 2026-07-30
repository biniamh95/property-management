// ============================================================
// Service Provider Dashboard — Real API v2
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    const user = await requireAuth('service');
    if (!user) return;

    const nameEl = document.getElementById('userNameDisplay');
    if (nameEl) nameEl.textContent = user.name;

    initTabs();
    await loadServiceStats();
    await loadTasks();
    await initMessages();
    await loadServiceNotifications();
    setInterval(loadServiceNotifications, 60000);
});

function initTabs() {
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.target;
            document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.dash-section').forEach(s => s.classList.remove('active'));
            tab.classList.add('active');
            const sec = document.getElementById(target);
            if (sec) sec.classList.add('active');
            if (target === 'messages') loadContacts();
        });
    });

    // Status filter tabs
    document.querySelectorAll('.task-filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.task-filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            loadTasks(btn.dataset.status || '');
        });
    });
}

async function loadServiceStats() {
    const res = await API.service.get('get_stats');
    if (res.status !== 'success') return;
    const s = res.stats;
    setEl('statAssigned',   (s.approved || 0) + (s.in_progress || 0));
    setEl('statInProgress', s.in_progress || 0);
    setEl('statCompleted',  s.completed   || 0);
    setEl('statPending',    s.pending     || 0);
}

async function loadTasks(status = '') {
    const res = await API.service.get('get_tasks', status ? { status } : {});
    const tbody = document.querySelector('#tasksTable tbody');
    if (!tbody || res.status !== 'success') return;

    if (!res.data.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="ph ph-toolbox"></i><p>No tasks assigned yet</p></td></tr>';
        return;
    }

    tbody.innerHTML = res.data.map(t => {
        const prioColor = { urgent:'var(--accent-danger)', high:'var(--accent-warning)', medium:'var(--accent-info)', low:'var(--text-muted)' }[t.priority] || 'var(--text-muted)';
        const canStart     = t.status === 'approved';
        const canComplete  = t.status === 'in_progress';

        return `
        <tr>
            <td style="color:var(--text-muted);font-size:0.8rem">#${t.id}</td>
            <td>
                <div style="font-weight:700">${t.title}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${t.category}</div>
            </td>
            <td>
                <div style="font-weight:600">Unit ${t.unit_number}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${t.property_name}</div>
                ${t.tenant_name ? `<div style="font-size:0.72rem;color:var(--text-muted)">${t.tenant_name}${t.tenant_phone ? ' · '+t.tenant_phone : ''}</div>` : ''}
            </td>
            <td>
                <div style="font-size:0.85rem;max-width:200px">${(t.issue||'').substring(0,80)}${t.issue?.length>80?'…':''}</div>
            </td>
            <td><span style="font-weight:600;color:${prioColor}">${t.priority}</span></td>
            <td>${UI.statusBadge(t.status)}</td>
            <td>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap">
                    ${canStart    ? `<button class="action-btn" style="font-size:0.78rem;background:var(--accent-info-light);color:var(--accent-info);border-color:transparent" onclick="updateTaskStatus(${t.id},'in_progress')"><i class="ph ph-play"></i> Start</button>` : ''}
                    ${canComplete ? `<button class="action-btn" style="font-size:0.78rem;background:var(--accent-success-light);color:var(--accent-success);border-color:transparent" onclick="openCompleteModal(${t.id})"><i class="ph ph-check-circle"></i> Complete</button>` : ''}
                    ${!canStart && !canComplete ? `<span style="font-size:0.78rem;color:var(--text-muted)">${t.status}</span>` : ''}
                </div>
            </td>
        </tr>`;
    }).join('');
}

async function updateTaskStatus(taskId, status, cost = 0, notes = '') {
    const res = await API.service.post('update_status', { task_id: taskId, status, actual_cost: cost, notes });
    if (res.status === 'success') {
        UI.showToast('Task updated to: ' + status, 'success');
        await loadServiceStats();
        const activeFilter = document.querySelector('.task-filter-btn.active')?.dataset.status || '';
        await loadTasks(activeFilter);
    } else {
        UI.showToast(res.message || 'Failed to update', 'error');
    }
}
window.updateTaskStatus = updateTaskStatus;

window.openCompleteModal = function(taskId) {
    document.getElementById('completeTaskId').value = taskId;
    openModal('completeTaskModal');
};

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('completeTaskForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn  = form.querySelector('[type=submit]');
        const id   = form.querySelector('[name=task_id]').value;
        const cost = form.querySelector('[name=actual_cost]').value;
        const note = form.querySelector('[name=notes]').value;
        UI.setLoading(btn, true);
        await updateTaskStatus(id, 'completed', cost, note);
        UI.setLoading(btn, false);
        closeModal('completeTaskModal');
        form.reset();
    });

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await API.logout();
            window.location.href = '../login.html';
        });
    }
});

function setEl(id, val) { const e = document.getElementById(id); if (e) e.textContent = val ?? '—'; }

// ── Service Notification Badge ────────────────────────────────
async function loadServiceNotifications() {
    const res   = await API.service.get('get_notifications');
    const btn   = document.getElementById('notifBtn');
    const badge = btn?.querySelector('.badge');
    if (!btn || res.status !== 'success') return;

    const unread = res.unread_count || 0;
    if (badge) {
        badge.textContent   = unread > 9 ? '9+' : (unread > 0 ? unread : '');
        badge.style.display = unread > 0 ? 'flex' : 'none';
    }

    if (!btn._notifWired) {
        btn._notifWired = true;
        btn.addEventListener('click', async () => {
            const latest = await API.service.get('get_notifications');
            const notifs = latest.data || [];
            if (!notifs.length) { UI.showToast('No notifications', 'info', 2000); return; }
            await API.service.post('mark_notifications_read');
            if (badge) { badge.textContent = ''; badge.style.display = 'none'; }
            notifs.slice(0, 3).forEach((n, i) => {
                setTimeout(() => UI.showToast(`${n.title}: ${n.message}`, 'info', 6000), i * 400);
            });
        });
    }
}

// ============================================================
// Maintenance Page — Real API v2
// ============================================================
let allMaintenance = [], serviceProviders = [];

document.addEventListener('DOMContentLoaded', async () => {
    await Promise.all([loadMaintenance(), loadServiceProviders(), loadMaintenanceUnits()]);
    initAddMaintenanceForm();
    initAssignForm();
    initStatusFilter();
});

async function loadMaintenance() {
    const res = await API.landlord.get('get_maintenance');
    if (res.status !== 'success') { UI.showToast('Failed to load maintenance', 'error'); return; }
    allMaintenance = res.data;

    const open      = allMaintenance.filter(m => !['completed','rejected'].includes(m.status)).length;
    const completed = allMaintenance.filter(m => m.status === 'completed').length;
    const urgent    = allMaintenance.filter(m => m.priority === 'urgent' && m.status !== 'completed').length;
    const totalCost = allMaintenance.reduce((s,m) => s + parseFloat(m.actual_cost||0), 0);

    setEl('statOpenRequests',  open);
    setEl('statCompleted',     completed);
    setEl('statUrgent',        urgent);
    setEl('statMaintenanceCost', UI.formatCurrency(totalCost));

    renderMaintenanceTable(allMaintenance);
    renderUrgentCards(allMaintenance);
}

function renderUrgentCards(items) {
    const grid = document.getElementById('urgentCardsGrid');
    if (!grid) return;
    const urgent = items.filter(m => ['urgent','high'].includes(m.priority) && !['completed','rejected'].includes(m.status));
    if (!urgent.length) { grid.innerHTML = '<p style="color:var(--text-muted);padding:0.5rem 0">No urgent requests. All clear!</p>'; return; }
    const prioColors = { urgent:'var(--accent-danger)', high:'var(--accent-warning)' };
    grid.innerHTML = urgent.slice(0,4).map(m => `
        <div class="card" style="border-left:4px solid ${prioColors[m.priority]||'var(--accent-info)'};">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:0.75rem">
                <div>
                    <div style="font-weight:700;font-size:0.95rem">${m.title}</div>
                    <div style="font-size:0.8rem;color:var(--text-muted)">${m.property_name} — Unit ${m.unit_number}</div>
                </div>
                ${UI.priorityBadge(m.priority)}
            </div>
            <p style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:0.75rem">${m.issue.substring(0,100)}${m.issue.length>100?'...':''}</p>
            <div style="display:flex;justify-content:space-between;align-items:center">
                <span style="font-size:0.75rem;color:var(--text-muted)">${UI.timeAgo(m.created_at)}</span>
                ${m.status==='pending' ? `<button class="action-btn" style="font-size:0.8rem;" onclick="openAssignForm(${m.id})"><i class="ph ph-user-plus"></i> Assign</button>` : UI.statusBadge(m.status)}
            </div>
        </div>
    `).join('');
}

function renderMaintenanceTable(items) {
    const tbody = document.querySelector('#maintenanceTable tbody');
    if (!tbody) return;
    if (!items.length) { tbody.innerHTML = UI.emptyState(8, 'No maintenance requests found.'); return; }
    tbody.innerHTML = items.map(m => `
        <tr>
            <td style="color:var(--text-muted);font-size:0.8rem">#${m.id}</td>
            <td>
                <div style="font-weight:600">${m.title}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${m.category}</div>
            </td>
            <td>
                <div>Unit ${m.unit_number}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${m.property_name}</div>
            </td>
            <td>${UI.priorityBadge(m.priority)}</td>
            <td>${UI.statusBadge(m.status)}</td>
            <td>${m.assigned_name || '<span style="color:var(--text-muted)">Unassigned</span>'}</td>
            <td style="color:var(--accent-warning);font-weight:500">${m.actual_cost > 0 ? UI.formatCurrency(m.actual_cost) : (m.estimated_cost > 0 ? '~'+UI.formatCurrency(m.estimated_cost) : '—')}</td>
            <td>
                <div style="display:flex;gap:0.4rem">
                    ${m.status==='pending'?`<button class="action-btn" style="font-size:0.8rem;" onclick="openAssignForm(${m.id})"><i class="ph ph-user-plus"></i> Assign</button>`:''}
                    <button class="action-btn" style="font-size:0.8rem;" onclick="openUpdateStatus(${m.id},'${m.status}')"><i class="ph ph-arrows-clockwise"></i> Status</button>
                </div>
            </td>
        </tr>
    `).join('');
}

async function loadServiceProviders() {
    const res = await API.landlord.get('get_service_providers');
    if (res.status === 'success') {
        serviceProviders = res.data;
        const sel = document.getElementById('serviceProviderSelect');
        if (sel) {
            sel.innerHTML = '<option value="" disabled selected>Select Provider</option>' +
                res.data.map(s => `<option value="${s.id}">${s.name}${s.phone?' ('+s.phone+')':''}</option>`).join('');
        }
    }
}

async function loadMaintenanceUnits() {
    const res = await API.landlord.get('get_units');
    const sel = document.getElementById('maintenanceUnitSelect');
    if (!sel || res.status !== 'success') return;
    sel.innerHTML = '<option value="" disabled selected>Select Unit</option>' +
        res.data.map(u => `<option value="${u.id}">${u.property_name} — Unit ${u.unit_number}</option>`).join('');
}

window.openAssignForm = async function(taskId) {
    document.getElementById('assignTaskId').value = taskId;
    openModal('assignMaintenanceModal');
};

function initAssignForm() {
    const form = document.getElementById('assignTaskForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = { task_id: document.getElementById('assignTaskId').value, service_id: document.getElementById('serviceProviderSelect').value };
        const res = await API.landlord.post('assign_maintenance', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast(res.message || 'Task assigned!', 'success');
            closeModal('assignMaintenanceModal');
            form.reset();
            await loadMaintenance();
        } else {
            UI.showToast(res.message || 'Failed', 'error');
        }
    });
}

window.openUpdateStatus = function(taskId, currentStatus) {
    document.getElementById('updateStatusTaskId').value = taskId;
    document.getElementById('updateStatusSelect').value = currentStatus;
    openModal('updateStatusModal');
};

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('updateStatusForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('update_maintenance_status', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Status updated!', 'success');
            closeModal('updateStatusModal');
            await loadMaintenance();
        } else {
            UI.showToast(res.message || 'Failed', 'error');
        }
    });
});

function initAddMaintenanceForm() {
    const form = document.getElementById('addMaintenanceForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('add_maintenance', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Work order created!', 'success');
            form.reset();
            closeModal('addMaintenanceModal');
            await loadMaintenance();
        } else {
            UI.showToast(res.message || 'Failed', 'error');
        }
    });
}

function initStatusFilter() {
    const sel = document.getElementById('maintenanceStatusFilter');
    if (!sel) return;
    sel.addEventListener('change', () => {
        const v = sel.value;
        renderMaintenanceTable(v === 'all' ? allMaintenance : allMaintenance.filter(m => m.status === v));
    });
}

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }

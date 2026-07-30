// ============================================================
// Tenants Page — Real API v2
// ============================================================
let allTenants = [];

document.addEventListener('DOMContentLoaded', async () => {
    await loadTenants();
    await loadAvailableUnits();
    initAddTenantForm();
    initLeaseFilter();
});

async function loadTenants() {
    const res = await API.landlord.get('get_tenants');
    if (res.status !== 'success') { UI.showToast('Failed to load tenants', 'error'); return; }
    allTenants = res.data;

    const total    = allTenants.length;
    const expiring = allTenants.filter(t => t.days_until_expiry !== null && t.days_until_expiry >= 0 && t.days_until_expiry <= 30).length;
    const revenue  = allTenants.reduce((s,t) => s + parseFloat(t.rent_amount||0), 0);

    setEl('statTotalTenants',   total);
    setEl('statExpiringLeases', expiring);
    setEl('statMonthlyRent',    UI.formatCurrency(revenue));

    renderTenantsTable(allTenants);
    renderLeasingAlerts(allTenants);
}

function renderTenantsTable(tenants) {
    const tbody = document.querySelector('#tenantsTable tbody');
    if (!tbody) return;
    if (!tenants.length) { tbody.innerHTML = UI.emptyState(7, 'No tenants found. Add a tenant below.'); return; }
    tbody.innerHTML = tenants.map(t => {
        const days = t.days_until_expiry;
        let expiryBadge = '';
        if (days !== null) {
            if (days < 0) expiryBadge = `<span class="badge badge-danger">Expired</span>`;
            else if (days <= 30) expiryBadge = `<span class="badge badge-warning">Exp. in ${days}d</span>`;
            else expiryBadge = `<span class="badge badge-success">${days}d left</span>`;
        }
        return `
        <tr>
            <td>
                <div style="display:flex;align-items:center;gap:0.75rem">
                    <div class="avatar-sm" style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--accent-primary),var(--accent-purple));display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:0.85rem;flex-shrink:0">${t.name[0].toUpperCase()}</div>
                    <div>
                        <div style="font-weight:600">${t.name}</div>
                        <div style="font-size:0.75rem;color:var(--text-muted)">${t.email}</div>
                    </div>
                </div>
            </td>
            <td>
                <div style="font-weight:600">Unit ${t.unit_number}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${t.property_name}</div>
            </td>
            <td style="font-weight:600;color:var(--accent-success)">${UI.formatCurrency(t.rent_amount)}/mo</td>
            <td>
                <div>${UI.formatDate(t.start_date)} → ${UI.formatDate(t.end_date)}</div>
                ${expiryBadge}
            </td>
            <td>${UI.statusBadge(t.lease_status || 'active')}</td>
            <td>${t.phone || '<span style="color:var(--text-muted)">—</span>'}</td>
            <td>
                <div style="display:flex;gap:0.4rem">
                    <button class="action-btn" style="font-size:0.8rem;" onclick="viewTenantPayments(${t.id},'${escapeHtml(t.name)}')">
                        <i class="ph ph-receipt"></i> History
                    </button>
                    <button class="action-btn" style="font-size:0.8rem;color:var(--accent-success);background:var(--accent-success-light);border-color:transparent;" onclick="recordPaymentModal(${t.id})">
                        <i class="ph ph-money"></i> Record
                    </button>
                    <button class="action-btn" style="font-size:0.8rem;color:var(--accent-danger);" onclick="removeTenant(${t.id},'${escapeHtml(t.name)}')">
                        <i class="ph ph-user-minus"></i>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

function renderLeasingAlerts(tenants) {
    const alertsContainer = document.getElementById('leasingAlerts');
    if (!alertsContainer) return;
    const expiring = tenants.filter(t => t.days_until_expiry !== null && t.days_until_expiry >= 0 && t.days_until_expiry <= 60);
    if (!expiring.length) { alertsContainer.innerHTML = ''; return; }
    alertsContainer.innerHTML = `
        <div class="card" style="border-left:4px solid var(--accent-warning);padding:1rem 1.5rem;margin-bottom:1.5rem;">
            <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.75rem">
                <i class="ph ph-warning" style="color:var(--accent-warning);font-size:1.2rem"></i>
                <h4 style="margin:0;font-size:0.95rem">Lease Expiry Alerts — ${expiring.length} lease${expiring.length!==1?'s':''} expiring within 60 days</h4>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem">
                ${expiring.map(t=>`
                    <div style="background:var(--accent-warning-light);border-radius:var(--radius-md);padding:0.5rem 0.75rem;font-size:0.8rem">
                        <strong>${t.name}</strong> — Unit ${t.unit_number} — <span style="color:var(--accent-danger)">${t.days_until_expiry}d remaining</span>
                    </div>
                `).join('')}
            </div>
        </div>`;
}

async function loadAvailableUnits() {
    const res = await API.landlord.get('get_available_units');
    const sel = document.getElementById('tenantUnitSelect');
    if (!sel || res.status !== 'success') return;
    sel.innerHTML = '<option value="" disabled selected>Select Vacant Unit</option>' +
        res.data.map(u => `<option value="${u.id}">${u.property_name} — Unit ${u.unit_number} ($${u.rent_amount}/mo)</option>`).join('');
}

function initAddTenantForm() {
    const form = document.getElementById('addTenantForm');
    if (!form) return;
    // Auto-fill rent when unit selected
    form.querySelector('#tenantUnitSelect')?.addEventListener('change', async function() {
        const res = await API.landlord.get('get_available_units');
        const unit = res.data?.find(u => u.id == this.value);
        const rentField = form.querySelector('[name=monthly_rent]');
        if (unit && rentField) rentField.value = unit.rent_amount;
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('add_tenant', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Tenant added & lease created!', 'success');
            form.reset();
            closeModal('addTenantModal');
            await loadTenants();
            await loadAvailableUnits();
        } else {
            UI.showToast(res.message || 'Failed to add tenant', 'error');
        }
    });
}

async function removeTenant(tenantId, name) {
    if (!confirm(`Remove tenant "${name}"? This will terminate their lease and mark the unit as vacant.`)) return;
    const res = await API.landlord.post('remove_tenant', { tenant_id: tenantId });
    if (res.status === 'success') {
        UI.showToast('Tenant removed', 'success');
        await loadTenants();
        await loadAvailableUnits();
    } else {
        UI.showToast(res.message || 'Failed', 'error');
    }
}

async function viewTenantPayments(tenantId, name) {
    openModal('tenantPaymentsModal');
    const title = document.getElementById('paymentsModalTitle');
    if (title) title.textContent = `Payment History — ${name}`;
    document.getElementById('paymentTenantId').value = tenantId;

    // Fetch payments filtered by this specific tenant_id
    const res = await API.landlord.get('get_tenant_payments', { tenant_id: tenantId });
    const tbody = document.querySelector('#tenantPaymentsTable tbody');
    if (!tbody) return;

    if (res.status !== 'success' || !res.data?.length) {
        tbody.innerHTML = UI.emptyState(5, 'No payment history for this tenant');
        return;
    }

    tbody.innerHTML = res.data.map(p => `
        <tr>
            <td>${UI.formatDate(p.paid_date || p.created_at)}</td>
            <td style="font-weight:600;color:var(--accent-success)">${UI.formatCurrency(p.amount)}</td>
            <td>${p.payment_type}</td>
            <td>${p.payment_method || '—'}</td>
            <td>${UI.statusBadge(p.status)}</td>
        </tr>
    `).join('');
}

function initLeaseFilter() {
    const filter = document.getElementById('leaseStatusFilter');
    if (!filter) return;
    filter.addEventListener('change', () => {
        const val = filter.value;
        const filtered = val === 'all' ? allTenants : allTenants.filter(t => {
            if (val === 'expiring') return t.days_until_expiry !== null && t.days_until_expiry >= 0 && t.days_until_expiry <= 30;
            return (t.lease_status || 'active') === val;
        });
        renderTenantsTable(filtered);
    });
}

async function recordPaymentModal(tenantId) {
    document.getElementById('recordPaymentTenantId').value = tenantId;
    openModal('recordPaymentModal');
}
window.recordPaymentModal = recordPaymentModal;

// Record payment form
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('recordPaymentForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('record_payment', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Payment recorded!', 'success');
            form.reset();
            closeModal('recordPaymentModal');
            await loadTenants();
        } else {
            UI.showToast(res.message || 'Failed to record payment', 'error');
        }
    });
});

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }
function escapeHtml(str) { return String(str).replace(/['"&<>]/g, c=>({'\'':'&#39;','"':'&quot;','&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

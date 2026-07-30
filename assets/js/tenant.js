// ============================================================
// Tenant Dashboard — Real API v2
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    const user = await requireAuth('tenant');
    if (!user) return;

    // Set name
    const nameEl = document.getElementById('userNameDisplay');
    if (nameEl) nameEl.textContent = user.name;

    // Nav tabs
    initTabs();

    // Load all sections
    await loadTenantDashboard();

    // Init message system
    await initMessages();

    // Load notification badge
    await loadTenantNotifications();

    // Refresh notification badge every 60s
    setInterval(loadTenantNotifications, 60000);
});

// ── Tab Navigation ────────────────────────────────────────────
function initTabs() {
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.target;
            document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.dash-section').forEach(s => s.classList.remove('active'));
            tab.classList.add('active');
            const sec = document.getElementById(target);
            if (sec) sec.classList.add('active');

            // Lazy-load section data
            if (target === 'payments')    loadPayments();
            if (target === 'maintenance') loadTenantMaintenance();
            if (target === 'messages')    loadContacts();
        });
    });
}

// ── Overview ──────────────────────────────────────────────────
async function loadTenantDashboard() {
    const res = await API.tenant.get('get_dashboard');
    if (res.status !== 'success' || !res.data) {
        setEl('myProperty',  'Not assigned to any unit');
        setEl('myUnit',      '—');
        setEl('myRent',      '—');
        setEl('myLease',     '—');
        setEl('myBalance',   '—');
        setEl('myMaintOpen', '—');
        return;
    }
    const d = res.data;
    setEl('myProperty',  d.property_name   || '—');
    setEl('myUnit',      d.unit_number      ? 'Unit ' + d.unit_number : '—');
    setEl('myRent',      UI.formatCurrency(d.monthly_rent || d.rent_amount));
    setEl('myBalance',   UI.formatCurrency(d.balance));
    setEl('myMaintOpen', d.open_maintenance);
    setEl('myAddress',   d.address || '—');
    setEl('myBeds',      (d.bedrooms || '?') + ' bed / ' + (d.bathrooms || '?') + ' bath');
    setEl('mySqft',      d.sqft ? d.sqft + ' sqft' : '—');

    const leaseEl = document.getElementById('myLease');
    if (leaseEl && d.start_date) {
        const days = d.days_remaining;
        const color = days < 30 ? 'var(--accent-danger)' : days < 90 ? 'var(--accent-warning)' : 'var(--accent-success)';
        leaseEl.innerHTML = `${UI.formatDate(d.start_date)} → ${UI.formatDate(d.end_date)} <span style="color:${color};font-size:0.8rem">(${days}d left)</span>`;
    }

    // Show/hide pay rent button based on balance
    const payBtn = document.getElementById('payRentBtn');
    if (payBtn) payBtn.style.display = 'inline-flex';

    // Pre-fill payment amount
    const amountEl = document.getElementById('paymentAmount');
    if (amountEl) amountEl.value = d.monthly_rent || d.rent_amount || 0;
}

// ── Payments ──────────────────────────────────────────────────
async function loadPayments() {
    const res = await API.tenant.get('get_payments');
    const tbody = document.querySelector('#paymentsTable tbody');
    if (!tbody) return;
    if (!res.data?.length) { tbody.innerHTML = '<tr><td colspan="5" class="empty-state"><i class="ph ph-receipt"></i><p>No payment history</p></td></tr>'; return; }
    tbody.innerHTML = res.data.map(p => `
        <tr>
            <td style="color:var(--text-muted);font-size:0.8rem">#${p.id}</td>
            <td>${UI.formatDate(p.paid_date)}</td>
            <td style="font-weight:700;color:var(--accent-success)">${UI.formatCurrency(p.amount)}</td>
            <td>${p.payment_type}</td>
            <td>${UI.statusBadge(p.status)}</td>
        </tr>
    `).join('');
}

// ── Pay Rent Form ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('submitPaymentForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = {
            amount:         form.querySelector('[name=amount]').value,
            payment_method: form.querySelector('[name=payment_method]')?.value || 'cash',
            reference:      form.querySelector('[name=reference]')?.value || '',
        };
        const res = await API.tenant.post('pay_rent', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast(res.message, 'success');
            togglePayForm(false);
            await loadPayments();
            await loadTenantDashboard();
        } else {
            UI.showToast(res.message || 'Payment failed', 'error');
        }
    });
});

// ── Maintenance ───────────────────────────────────────────────
async function loadTenantMaintenance() {
    const res = await API.tenant.get('get_maintenance');
    const tbody = document.querySelector('#tenantMaintenanceTable tbody');
    if (!tbody) return;
    if (!res.data?.length) { tbody.innerHTML = '<tr><td colspan="5" class="empty-state"><i class="ph ph-wrench"></i><p>No requests yet</p></td></tr>'; return; }
    tbody.innerHTML = res.data.map(m => `
        <tr>
            <td style="color:var(--text-muted);font-size:0.8rem">#${m.id}</td>
            <td>
                <div style="font-weight:600">${m.title}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${m.category}</div>
            </td>
            <td>${UI.priorityBadge(m.priority)}</td>
            <td>${UI.statusBadge(m.status)}</td>
            <td>
                ${m.assigned_name
                    ? `<div style="font-size:0.82rem"><i class="ph ph-user-gear"></i> ${m.assigned_name}</div>`
                    : '<span style="color:var(--text-muted);font-size:0.8rem">Pending assignment</span>'}
            </td>
        </tr>
    `).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('submitMaintenanceForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = {
            title:    form.querySelector('[name=title]').value,
            issue:    form.querySelector('[name=issue]').value,
            priority: form.querySelector('[name=priority]').value,
            category: form.querySelector('[name=category]').value,
        };
        const res = await API.tenant.post('submit_maintenance', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Request submitted!', 'success');
            form.reset();
            toggleMaintForm(false);
            await loadTenantMaintenance();
        } else {
            UI.showToast(res.message || 'Failed', 'error');
        }
    });
});

// ── Helpers ───────────────────────────────────────────────────
function setEl(id, val) { const e = document.getElementById(id); if (e) e.textContent = val ?? '—'; }

function togglePayForm(show) {
    const el = document.getElementById('paymentFormWrap');
    if (el) el.style.display = show === false ? 'none' : (el.style.display === 'none' ? 'block' : 'none');
}
window.togglePayForm = togglePayForm;

function toggleMaintForm(show) {
    const el = document.getElementById('maintenanceFormWrap');
    if (el) el.style.display = show === false ? 'none' : (el.style.display === 'none' ? 'block' : 'none');
}
window.toggleMaintForm = toggleMaintForm;

// ── Tenant Notification Badge ─────────────────────────────────
async function loadTenantNotifications() {
    const res   = await API.tenant.get('get_notifications');
    const btn   = document.getElementById('notifBtn');
    const badge = document.getElementById('notifBadge') || btn?.querySelector('.badge');
    if (!btn || res.status !== 'success') return;

    const unread = res.unread_count || 0;
    if (badge) {
        badge.textContent   = unread > 9 ? '9+' : (unread > 0 ? unread : '');
        badge.style.display = unread > 0 ? 'flex' : 'none';
    }

    // Wire bell click to show a simple notification list
    if (!btn._notifWired) {
        btn._notifWired = true;
        btn.addEventListener('click', async () => {
            const latest = await API.tenant.get('get_notifications');
            const notifs = latest.data || [];
            if (!notifs.length) { UI.showToast('No notifications', 'info', 2000); return; }

            // Mark read
            await API.tenant.post('mark_notifications_read');
            if (badge) { badge.textContent = ''; badge.style.display = 'none'; }

            // Show last 3 as toasts
            notifs.slice(0, 3).forEach((n, i) => {
                setTimeout(() => UI.showToast(`${n.title}: ${n.message}`, 'info', 6000), i * 400);
            });
        });
    }
}

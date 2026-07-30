// ============================================================
// Properties Page — Real API v2
// ============================================================
let allProperties = [];

document.addEventListener('DOMContentLoaded', async () => {
    await loadProperties();
    initPropertyForm();
    initEditPropertyForm();
    initAddUnitForm();
});

async function loadProperties() {
    const res = await API.landlord.get('get_properties');
    if (res.status !== 'success') { UI.showToast('Failed to load properties', 'error'); return; }
    allProperties = res.data;

    // KPIs
    const totalProps = allProperties.length;
    const totalUnits = allProperties.reduce((s,p) => s + parseInt(p.unit_count||0), 0);
    const totalValue = allProperties.reduce((s,p) => s + parseFloat(p.value_estimate||0), 0);
    const totalIncome= allProperties.reduce((s,p) => s + parseFloat(p.monthly_income||0), 0);

    setEl('propTotalCount',  totalProps);
    setEl('propTotalUnits',  totalUnits);
    setEl('propValuation',   UI.formatCurrency(totalValue));
    setEl('propMonthlyIncome', UI.formatCurrency(totalIncome));

    renderPropertyCards(allProperties);
    renderPropertiesTable(allProperties);

    // Populate unit property select
    const sel = document.getElementById('unitPropertySelect');
    if (sel) {
        sel.innerHTML = '<option value="" disabled selected>Select Property</option>' +
            allProperties.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    }
}

function renderPropertyCards(props) {
    const grid = document.getElementById('propertyCardsGrid');
    if (!grid) return;
    if (!props.length) { grid.innerHTML = '<p style="color:var(--text-muted)">No properties yet. Add your first property above.</p>'; return; }

    const typeColors = { residential:'icon-blue', commercial:'icon-purple', industrial:'icon-yellow', land:'icon-green' };
    const typeIcons  = { residential:'ph-house-line', commercial:'ph-buildings', industrial:'ph-factory', land:'ph-tree' };

    grid.innerHTML = props.map(p => {
        const occ = p.unit_count > 0 ? Math.round((p.occupied_count/p.unit_count)*100) : 0;
        const statusCls = p.status === 'active' ? 'success' : p.status === 'maintenance' ? 'warning' : 'secondary';
        return `
        <div class="card property-card" style="padding:0;overflow:hidden;">
            <div class="property-card-header" style="padding:1.5rem;background:linear-gradient(135deg,var(--accent-primary),var(--accent-purple));color:white;position:relative;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;">
                    <div>
                        <div class="kpi-icon ${typeColors[p.property_type]||'icon-blue'}" style="background:rgba(255,255,255,0.2);margin-bottom:0.75rem;">
                            <i class="ph ${typeIcons[p.property_type]||'ph-house-line'}"></i>
                        </div>
                        <h4 style="font-size:1rem;font-weight:700;margin:0 0 0.25rem">${p.name}</h4>
                        <p style="font-size:0.8rem;opacity:0.85;margin:0">${p.address}${p.city?', '+p.city:''}</p>
                    </div>
                    <span class="badge badge-${statusCls}" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.3);color:white">${p.status}</span>
                </div>
            </div>
            <div style="padding:1.25rem;">
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.75rem;margin-bottom:1rem;">
                    <div style="text-align:center;">
                        <div style="font-size:1.25rem;font-weight:700;color:var(--accent-primary)">${p.unit_count}</div>
                        <div style="font-size:0.7rem;color:var(--text-muted)">Total Units</div>
                    </div>
                    <div style="text-align:center;">
                        <div style="font-size:1.25rem;font-weight:700;color:var(--accent-success)">${occ}%</div>
                        <div style="font-size:0.7rem;color:var(--text-muted)">Occupancy</div>
                    </div>
                    <div style="text-align:center;">
                        <div style="font-size:1.25rem;font-weight:700;color:var(--accent-success)">${UI.formatCurrency(p.monthly_income)}</div>
                        <div style="font-size:0.7rem;color:var(--text-muted)">Monthly</div>
                    </div>
                </div>
                <div class="progress-bar-wrap" style="background:var(--bg-main);border-radius:99px;height:6px;overflow:hidden;margin-bottom:1rem;">
                    <div style="height:100%;width:${occ}%;background:linear-gradient(90deg,var(--accent-primary),var(--accent-purple));border-radius:99px;transition:width 0.6s ease;"></div>
                </div>
                <div style="display:flex;gap:0.5rem;">
                    <button class="action-btn" style="flex:1;justify-content:center;font-size:0.8rem;" onclick="viewUnits(${p.id},'${escapeHtml(p.name)}')">
                        <i class="ph ph-door"></i> Units
                    </button>
                    <button class="action-btn" style="flex:1;justify-content:center;font-size:0.8rem;" onclick="openEditProperty(${p.id})">
                        <i class="ph ph-pencil-simple"></i> Edit
                    </button>
                    <button class="action-btn" style="justify-content:center;font-size:0.8rem;color:var(--accent-danger);background:var(--accent-danger-light);border-color:transparent;" onclick="deleteProperty(${p.id},'${escapeHtml(p.name)}')">
                        <i class="ph ph-trash"></i>
                    </button>
                </div>
            </div>
        </div>`;
    }).join('');
}

function renderPropertiesTable(props) {
    const tbody = document.querySelector('#propertiesTable tbody');
    if (!tbody) return;
    if (!props.length) { tbody.innerHTML = UI.emptyState(6, 'No properties found. Add your first property.'); return; }
    tbody.innerHTML = props.map(p => `
        <tr>
            <td style="color:var(--text-muted);font-size:0.8rem">#${p.id}</td>
            <td>
                <div style="font-weight:600">${p.name}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${p.property_type}</div>
            </td>
            <td>
                <div>${p.address}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${[p.city,p.state,p.zip].filter(Boolean).join(', ')}</div>
            </td>
            <td>${p.unit_count} units (${p.occupied_count} occupied)</td>
            <td>${UI.formatCurrency(p.value_estimate)}</td>
            <td>${UI.statusBadge(p.status)}</td>
            <td>
                <div style="display:flex;gap:0.4rem;justify-content:flex-end">
                    <button class="action-btn" style="font-size:0.8rem;" onclick="viewUnits(${p.id},'${escapeHtml(p.name)}')"><i class="ph ph-door"></i> Units</button>
                    <button class="action-btn" style="font-size:0.8rem;" onclick="openEditProperty(${p.id})"><i class="ph ph-pencil-simple"></i> Edit</button>
                    <button class="action-btn" style="font-size:0.8rem;color:var(--accent-danger);" onclick="deleteProperty(${p.id},'${escapeHtml(p.name)}')"><i class="ph ph-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

function initPropertyForm() {
    const form = document.getElementById('addPropertyForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const fd = new FormData(form);
        const data = Object.fromEntries(fd.entries());
        const res = await API.landlord.post('add_property', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Property added successfully!', 'success');
            form.reset();
            closeModal('addPropertyModal');
            await loadProperties();
        } else {
            UI.showToast(res.message || 'Failed to add property', 'error');
        }
    });
}

function openEditProperty(id) {
    const p = allProperties.find(x => x.id == id);
    if (!p) return;
    document.getElementById('editPropId').value    = p.id;
    document.getElementById('editPropName').value  = p.name;
    document.getElementById('editPropAddress').value = p.address;
    document.getElementById('editPropCity').value  = p.city || '';
    document.getElementById('editPropState').value = p.state || '';
    document.getElementById('editPropZip').value   = p.zip || '';
    document.getElementById('editPropType').value  = p.property_type;
    document.getElementById('editPropValue').value = p.value_estimate;
    document.getElementById('editPropStatus').value= p.status;
    openModal('editPropertyModal');
}

function initEditPropertyForm() {
    const form = document.getElementById('editPropertyForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('update_property', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Property updated!', 'success');
            closeModal('editPropertyModal');
            await loadProperties();
        } else {
            UI.showToast(res.message || 'Update failed', 'error');
        }
    });
}

async function deleteProperty(id, name) {
    if (!confirm(`Delete property "${name}"? This will also delete all units. This cannot be undone.`)) return;
    const res = await API.landlord.post('delete_property', { id });
    if (res.status === 'success') {
        UI.showToast('Property deleted', 'success');
        await loadProperties();
    } else {
        UI.showToast(res.message || 'Delete failed', 'error');
    }
}

// Units panel
async function viewUnits(propId, propName) {
    openModal('unitsModal');
    const title = document.getElementById('unitsModalTitle');
    if (title) title.textContent = `Units — ${propName}`;

    // Sync both hidden fields
    const f1 = document.getElementById('unitsPropId');
    const f2 = document.getElementById('unitsPropIdHidden');
    if (f1) f1.value = propId;
    if (f2) f2.value = propId;

    const res = await API.landlord.get('get_units', { property_id: propId });
    const tbody = document.querySelector('#unitsTable tbody');
    if (!tbody) return;
    if (!res.data?.length) { tbody.innerHTML = UI.emptyState(6, 'No units found. Add a unit below.'); return; }
    tbody.innerHTML = res.data.map(u => `
        <tr>
            <td style="font-weight:600">Unit ${u.unit_number}</td>
            <td>${u.bedrooms}bd / ${u.bathrooms}ba${u.sqft?' / '+u.sqft+'sqft':''}</td>
            <td style="font-weight:600;color:var(--accent-success)">${UI.formatCurrency(u.rent_amount)}/mo</td>
            <td>${UI.statusBadge(u.status)}</td>
            <td>${u.tenant_name ? `<div style="font-weight:500">${u.tenant_name}</div><div style="font-size:0.75rem;color:var(--text-muted)">${u.tenant_email||''}</div>` : '<span style="color:var(--text-muted)">Vacant</span>'}</td>
            <td>
                <button class="action-btn" style="font-size:0.8rem;color:var(--accent-danger);" onclick="deleteUnit(${u.id},'${u.unit_number}')"><i class="ph ph-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

function initAddUnitForm() {
    const form = document.getElementById('addUnitForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('add_unit', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Unit added!', 'success');
            form.reset();
            const propId = document.getElementById('unitsPropId').value;
            await viewUnits(propId, '');
            await loadProperties();
        } else {
            UI.showToast(res.message || 'Failed to add unit', 'error');
        }
    });
}

async function deleteUnit(id, num) {
    if (!confirm(`Delete Unit ${num}? This cannot be undone.`)) return;
    const res = await API.landlord.post('delete_unit', { id });
    if (res.status === 'success') {
        UI.showToast('Unit deleted', 'success');
        const propId = document.getElementById('unitsPropId')?.value;
        if (propId) await viewUnits(propId, '');
        await loadProperties();
    } else {
        UI.showToast(res.message, 'error');
    }
}

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }
function escapeHtml(str) { return String(str).replace(/['"&<>]/g, c=>({'\'':'&#39;','"':'&quot;','&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

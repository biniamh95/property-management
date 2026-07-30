// ============================================================
// Equipment Page — Real API v2
// ============================================================
let allEquipment = [];

document.addEventListener('DOMContentLoaded', async () => {
    await loadEquipment();
    await loadEquipmentProperties();
    initAddEquipmentForm();
    initEditEquipmentForm();
});

async function loadEquipment() {
    const res = await API.landlord.get('get_equipment');
    if (res.status !== 'success') { UI.showToast('Failed to load equipment', 'error'); return; }
    allEquipment = res.data;

    const total      = allEquipment.length;
    const active     = allEquipment.filter(e=>e.status==='active').length;
    const totalValue = allEquipment.reduce((s,e)=>s+parseFloat(e.value_estimate||0),0);
    const goodCond   = allEquipment.filter(e=>['excellent','good'].includes(e.condition)).length;

    setEl('statTotalEquipment', total);
    setEl('statActiveEquipment',active);
    setEl('statEquipmentValue', UI.formatCurrency(totalValue));
    setEl('statGoodCondition',  goodCond);

    renderEquipmentCards(allEquipment);
    renderEquipmentTable(allEquipment);
}

async function loadEquipmentProperties() {
    const res = await API.landlord.get('get_properties');
    const sel = document.getElementById('equipmentPropertySelect');
    if (!sel || res.status !== 'success') return;
    sel.innerHTML = '<option value="">None / Unassigned</option>' +
        res.data.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
    // Also for edit modal
    const editSel = document.getElementById('editEquipmentProperty');
    if (editSel) editSel.innerHTML = sel.innerHTML;
}

function renderEquipmentCards(equipment) {
    const grid = document.getElementById('equipmentCardsGrid');
    if (!grid) return;
    if (!equipment.length) { grid.innerHTML = '<p style="color:var(--text-muted)">No equipment yet.</p>'; return; }
    const catIcons = { hvac:'ph-thermometer', plumbing:'ph-drop', electrical:'ph-lightning', construction:'ph-hard-hat', cleaning:'ph-broom', security:'ph-shield-check', it:'ph-desktop', other:'ph-wrench' };
    const condColors = { excellent:'var(--accent-success)', good:'var(--accent-success)', fair:'var(--accent-warning)', poor:'var(--accent-danger)' };

    grid.innerHTML = equipment.map(e => `
        <div class="card" style="padding:1.25rem">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:1rem">
                <div class="kpi-icon icon-purple"><i class="ph ${catIcons[e.category]||'ph-wrench'}"></i></div>
                ${UI.statusBadge(e.status)}
            </div>
            <h4 style="margin:0 0 0.25rem;font-size:0.95rem">${e.name}</h4>
            <p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 0.5rem">${e.category} ${e.serial_number?'· S/N: '+e.serial_number:''}</p>
            <div style="font-size:0.8rem;margin-bottom:1rem">
                <div style="display:flex;justify-content:space-between">
                    <span style="color:var(--text-muted)">Condition:</span>
                    <span style="font-weight:600;color:${condColors[e.condition]||'var(--text-secondary)'}">${e.condition}</span>
                </div>
                <div style="display:flex;justify-content:space-between">
                    <span style="color:var(--text-muted)">Value:</span>
                    <span style="font-weight:600">${UI.formatCurrency(e.value_estimate)}</span>
                </div>
                ${e.property_name?`<div style="color:var(--text-muted)">At: ${e.property_name}</div>`:''}
            </div>
            <div style="display:flex;gap:0.5rem">
                <button class="action-btn" style="flex:1;justify-content:center;font-size:0.8rem" onclick="openEditEquipment(${e.id})"><i class="ph ph-pencil-simple"></i> Edit</button>
                <button class="action-btn" style="justify-content:center;font-size:0.8rem;color:var(--accent-danger);" onclick="deleteEquipment(${e.id},'${escapeHtml(e.name)}')"><i class="ph ph-trash"></i></button>
            </div>
        </div>
    `).join('');
}

function renderEquipmentTable(equipment) {
    const tbody = document.querySelector('#equipmentTable tbody');
    if (!tbody) return;
    if (!equipment.length) { tbody.innerHTML = UI.emptyState(8,'No equipment found.'); return; }
    tbody.innerHTML = equipment.map(e => `
        <tr>
            <td style="font-weight:600">${e.name}</td>
            <td>${e.category}</td>
            <td style="font-family:monospace;font-size:0.8rem">${e.serial_number||'—'}</td>
            <td>${e.manufacturer||'—'}</td>
            <td style="font-weight:600">${UI.formatCurrency(e.value_estimate)}</td>
            <td>${UI.statusBadge(e.condition)}</td>
            <td>${e.property_name||'—'}</td>
            <td>${UI.statusBadge(e.status)}</td>
            <td>
                <div style="display:flex;gap:0.4rem">
                    <button class="action-btn" style="font-size:0.8rem" onclick="openEditEquipment(${e.id})"><i class="ph ph-pencil-simple"></i></button>
                    <button class="action-btn" style="font-size:0.8rem;color:var(--accent-danger)" onclick="deleteEquipment(${e.id},'${escapeHtml(e.name)}')"><i class="ph ph-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

function initAddEquipmentForm() {
    const form = document.getElementById('addEquipmentForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('add_equipment', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Equipment added!', 'success');
            form.reset(); closeModal('addEquipmentModal');
            await loadEquipment();
        } else UI.showToast(res.message||'Failed','error');
    });
}

function openEditEquipment(id) {
    const e = allEquipment.find(x=>x.id==id);
    if (!e) return;
    document.getElementById('editEquipmentId').value       = e.id;
    document.getElementById('editEquipmentName').value     = e.name;
    document.getElementById('editEquipmentCategory').value = e.category;
    document.getElementById('editEquipmentValue').value    = e.value_estimate;
    document.getElementById('editEquipmentCondition').value= e.condition;
    document.getElementById('editEquipmentStatus').value   = e.status;
    document.getElementById('editEquipmentNotes').value    = e.notes||'';
    const propSel = document.getElementById('editEquipmentProperty');
    if (propSel) propSel.value = e.assigned_property||'';
    openModal('editEquipmentModal');
}

function initEditEquipmentForm() {
    const form = document.getElementById('editEquipmentForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('update_equipment', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Equipment updated!', 'success');
            closeModal('editEquipmentModal');
            await loadEquipment();
        } else UI.showToast(res.message||'Failed','error');
    });
}

async function deleteEquipment(id, name) {
    if (!confirm(`Delete "${name}"?`)) return;
    const res = await API.landlord.post('delete_equipment', { id });
    if (res.status === 'success') { UI.showToast('Equipment deleted', 'success'); await loadEquipment(); }
    else UI.showToast(res.message||'Failed','error');
}

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }
function escapeHtml(s) { return String(s).replace(/['"&<>]/g, c=>({'\'':'&#39;','"':'&quot;','&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

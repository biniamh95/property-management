// ============================================================
// Vehicles Page — Real API v2
// ============================================================
let allVehicles = [];

document.addEventListener('DOMContentLoaded', async () => {
    await loadVehicles();
    initAddVehicleForm();
    initEditVehicleForm();
});

async function loadVehicles() {
    const res = await API.landlord.get('get_vehicles');
    if (res.status !== 'success') { UI.showToast('Failed to load vehicles', 'error'); return; }
    allVehicles = res.data;

    const total      = allVehicles.length;
    const active     = allVehicles.filter(v=>v.status==='active').length;
    const totalValue = allVehicles.reduce((s,v)=>s+parseFloat(v.value_estimate||0),0);
    const expiringSoon = allVehicles.filter(v => {
        if (!v.insurance_expiry) return false;
        const diff = (new Date(v.insurance_expiry) - new Date()) / 86400000;
        return diff >= 0 && diff <= 30;
    }).length;

    setEl('statTotalVehicles',   total);
    setEl('statActiveVehicles',  active);
    setEl('statFleetValue',      UI.formatCurrency(totalValue));
    setEl('statInsuranceExpiry', expiringSoon);

    renderVehicleCards(allVehicles);
    renderVehiclesTable(allVehicles);
}

function renderVehicleCards(vehicles) {
    const grid = document.getElementById('vehicleCardsGrid');
    if (!grid) return;
    if (!vehicles.length) { grid.innerHTML = '<p style="color:var(--text-muted)">No vehicles yet.</p>'; return; }
    const typeIcons = { sedan:'ph-car', suv:'ph-car', truck:'ph-truck', van:'ph-van', bus:'ph-bus', motorcycle:'ph-motorcycle', heavy_equipment:'ph-crane-tower', other:'ph-car-simple' };
    const statusColors = { active:'var(--accent-success)', maintenance:'var(--accent-warning)', inactive:'var(--text-muted)', sold:'var(--accent-danger)' };

    grid.innerHTML = vehicles.map(v => `
        <div class="card" style="padding:1.25rem">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:1rem">
                <div class="kpi-icon icon-blue"><i class="ph ${typeIcons[v.vehicle_type]||'ph-car'}"></i></div>
                ${UI.statusBadge(v.status)}
            </div>
            <h4 style="margin:0 0 0.25rem;font-size:0.95rem">${v.year} ${v.make} ${v.model}</h4>
            <p style="font-size:0.8rem;color:var(--text-muted);margin:0 0 1rem">${v.plate_number||'—'} ${v.color?'· '+v.color:''}</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-bottom:1rem;font-size:0.8rem">
                <div><span style="color:var(--text-muted)">Value:</span> <strong>${UI.formatCurrency(v.value_estimate)}</strong></div>
                <div><span style="color:var(--text-muted)">Mileage:</span> <strong>${(v.mileage||0).toLocaleString()} mi</strong></div>
                ${v.insurance_expiry?`<div colspan="2" style="color:var(--text-muted)">Insurance: ${UI.formatDate(v.insurance_expiry)}</div>`:''}
            </div>
            <div style="display:flex;gap:0.5rem">
                <button class="action-btn" style="flex:1;justify-content:center;font-size:0.8rem" onclick="openEditVehicle(${v.id})"><i class="ph ph-pencil-simple"></i> Edit</button>
                <button class="action-btn" style="justify-content:center;font-size:0.8rem;color:var(--accent-danger);" onclick="deleteVehicle(${v.id},'${v.year} ${v.make} ${v.model}')"><i class="ph ph-trash"></i></button>
            </div>
        </div>
    `).join('');
}

function renderVehiclesTable(vehicles) {
    const tbody = document.querySelector('#vehiclesTable tbody');
    if (!tbody) return;
    if (!vehicles.length) { tbody.innerHTML = UI.emptyState(8,'No vehicles found. Add your first vehicle.'); return; }
    tbody.innerHTML = vehicles.map(v => `
        <tr>
            <td style="font-weight:700">${v.year} ${v.make} ${v.model}</td>
            <td>${v.vehicle_type}</td>
            <td style="font-family:monospace">${v.plate_number||'—'}</td>
            <td>${v.color||'—'}</td>
            <td style="font-weight:600">${UI.formatCurrency(v.value_estimate)}</td>
            <td>${(v.mileage||0).toLocaleString()}</td>
            <td>${v.insurance_expiry ? UI.formatDate(v.insurance_expiry) : '—'}</td>
            <td>${UI.statusBadge(v.status)}</td>
            <td>
                <div style="display:flex;gap:0.4rem">
                    <button class="action-btn" style="font-size:0.8rem" onclick="openEditVehicle(${v.id})"><i class="ph ph-pencil-simple"></i></button>
                    <button class="action-btn" style="font-size:0.8rem;color:var(--accent-danger)" onclick="deleteVehicle(${v.id},'${v.year} ${v.make} ${v.model}')"><i class="ph ph-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

function initAddVehicleForm() {
    const form = document.getElementById('addVehicleForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('add_vehicle', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Vehicle added!', 'success');
            form.reset(); closeModal('addVehicleModal');
            await loadVehicles();
        } else UI.showToast(res.message || 'Failed', 'error');
    });
}

function openEditVehicle(id) {
    const v = allVehicles.find(x=>x.id==id);
    if (!v) return;
    document.getElementById('editVehicleId').value     = v.id;
    document.getElementById('editVehicleMake').value   = v.make;
    document.getElementById('editVehicleModel').value  = v.model;
    document.getElementById('editVehicleYear').value   = v.year;
    document.getElementById('editVehiclePlate').value  = v.plate_number||'';
    document.getElementById('editVehicleType').value   = v.vehicle_type;
    document.getElementById('editVehicleColor').value  = v.color||'';
    document.getElementById('editVehicleValue').value  = v.value_estimate;
    document.getElementById('editVehicleMileage').value= v.mileage||0;
    document.getElementById('editVehicleStatus').value = v.status;
    document.getElementById('editVehicleNotes').value  = v.notes||'';
    openModal('editVehicleModal');
}

function initEditVehicleForm() {
    const form = document.getElementById('editVehicleForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res = await API.landlord.post('update_vehicle', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Vehicle updated!', 'success');
            closeModal('editVehicleModal');
            await loadVehicles();
        } else UI.showToast(res.message || 'Failed', 'error');
    });
}

async function deleteVehicle(id, name) {
    if (!confirm(`Delete ${name}?`)) return;
    const res = await API.landlord.post('delete_vehicle', { id });
    if (res.status === 'success') { UI.showToast('Vehicle deleted', 'success'); await loadVehicles(); }
    else UI.showToast(res.message || 'Failed', 'error');
}

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }

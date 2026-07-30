// ============================================================
// Analytics Page — Real API v2
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    await loadAnalytics();
});

async function loadAnalytics() {
    const res = await API.landlord.get('get_analytics');
    if (res.status !== 'success') { UI.showToast('Failed to load analytics', 'error'); return; }
    const d = res.data;

    renderOccupancyChart(d.occupancy_by_property);
    renderRevenueTrendChart(d.revenue_trend);
    renderMaintenanceCategoryChart(d.maintenance_by_category);
    renderMaintenanceStatusChart(d.maintenance_by_status);
    renderTopPropertiesTable(d.top_properties);
    computeGlobalStats(d);
}

function computeGlobalStats(d) {
    const props = d.occupancy_by_property || [];
    const totalUnits = props.reduce((s,p)=>s+parseInt(p.total_units||0),0);
    const occupiedUnits = props.reduce((s,p)=>s+parseInt(p.occupied||0),0);
    const globalOcc = totalUnits > 0 ? ((occupiedUnits/totalUnits)*100).toFixed(1) : 0;

    const topRevenue = d.top_properties?.[0]?.revenue || 0;

    setEl('statGlobalOccupancy', globalOcc + '%');
    setEl('statTopRevenue', UI.formatCurrency(topRevenue));
    setEl('statTotalUnitsAnalytics', totalUnits);
    setEl('statOccupiedUnits', occupiedUnits);
}

function renderOccupancyChart(props) {
    const ctx = document.getElementById('occupancyChart');
    if (!ctx || !props?.length) return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridC  = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';

    new Chart(ctx, {
        type: 'bar',
        data: {
            labels: props.map(p => p.name.length > 18 ? p.name.substring(0,18)+'…' : p.name),
            datasets: [
                { label:'Total Units',    data: props.map(p=>p.total_units), backgroundColor:'#e0e7ff', borderRadius:4 },
                { label:'Occupied Units', data: props.map(p=>p.occupied),    backgroundColor:'#4f46e5', borderRadius:4 },
            ]
        },
        options: {
            responsive:true, maintainAspectRatio:false,
            plugins:{ legend:{position:'bottom',labels:{usePointStyle:true,padding:20}}, tooltip:{backgroundColor:'#0f172a',padding:10,cornerRadius:8} },
            scales:{ x:{grid:{display:false}}, y:{grid:{color:gridC},ticks:{stepSize:1}} }
        }
    });
}

function renderRevenueTrendChart(trend) {
    const ctx = document.getElementById('revenueTrendChart');
    if (!ctx || !trend?.length) return;
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: trend.map(r=>r.month),
            datasets:[{ label:'Revenue', data:trend.map(r=>parseFloat(r.revenue)), borderColor:'#10b981', backgroundColor:'rgba(16,185,129,0.1)', fill:true, tension:0.4, pointRadius:5, pointBackgroundColor:'#10b981' }]
        },
        options: {
            responsive:true, maintainAspectRatio:false,
            plugins:{ legend:{display:false}, tooltip:{backgroundColor:'#0f172a',padding:10,cornerRadius:8,callbacks:{label:c=>' '+UI.formatCurrency(c.parsed.y)}} },
            scales:{ x:{grid:{display:false}}, y:{ticks:{callback:v=>'$'+v.toLocaleString()}} }
        }
    });
}

function renderMaintenanceCategoryChart(cats) {
    const ctx = document.getElementById('maintenanceCategoryChart');
    if (!ctx || !cats?.length) return;
    const colors = ['#4f46e5','#8b5cf6','#10b981','#f59e0b','#ef4444','#3b82f6','#ec4899','#14b8a6'];
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: cats.map(c=>c.category),
            datasets:[{ data:cats.map(c=>c.count), backgroundColor:colors.slice(0,cats.length), borderWidth:2, borderColor:'#fff' }]
        },
        options:{ responsive:true, maintainAspectRatio:false, cutout:'60%', plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:16}}} }
    });
}

function renderMaintenanceStatusChart(statuses) {
    const ctx = document.getElementById('maintenanceStatusChart');
    if (!ctx || !statuses?.length) return;
    const colorMap = { pending:'#f59e0b', approved:'#3b82f6', in_progress:'#8b5cf6', completed:'#10b981', rejected:'#ef4444' };
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: statuses.map(s=>s.status),
            datasets:[{ data:statuses.map(s=>s.count), backgroundColor:statuses.map(s=>colorMap[s.status]||'#94a3b8'), borderWidth:2, borderColor:'#fff' }]
        },
        options:{ responsive:true, maintainAspectRatio:false, cutout:'60%', plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:16}}} }
    });
}

function renderTopPropertiesTable(props) {
    const tbody = document.querySelector('#topPropertiesTable tbody');
    if (!tbody || !props?.length) return;
    tbody.innerHTML = props.map((p,i) => `
        <tr>
            <td style="font-weight:700;color:var(--accent-primary)">#${i+1}</td>
            <td style="font-weight:600">${p.name}</td>
            <td>${p.units}</td>
            <td style="font-weight:700;color:var(--accent-success)">${UI.formatCurrency(p.revenue)}</td>
            <td>
                <div style="display:flex;align-items:center;gap:0.5rem">
                    <div style="flex:1;height:6px;background:var(--bg-main);border-radius:99px;overflow:hidden">
                        <div style="height:100%;width:${Math.min(100,p.revenue/100)}%;background:linear-gradient(90deg,var(--accent-primary),var(--accent-purple));border-radius:99px;"></div>
                    </div>
                </div>
            </td>
        </tr>
    `).join('');
}

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }

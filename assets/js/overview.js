// ============================================================
// Overview Dashboard — Real API v2
// ============================================================
let revenueChart, portfolioChart;

document.addEventListener('DOMContentLoaded', async () => {
    await loadOverviewStats();
    await loadRecentActivity();
    initDateFilter();
});

async function loadOverviewStats() {
    const res = await API.landlord.get('get_stats');
    if (res.status !== 'success') { UI.showToast('Failed to load stats', 'error'); return; }
    const s = res.stats;

    setKpi('statProperties',    s.properties);
    setKpi('statTenants',       s.tenants);
    setKpi('statMaintenance',   s.maintenance);
    setKpi('statVehicles',      s.vehicles);
    setKpi('statEquipment',     s.equipment);
    setKpi('statOccupancy',     s.occupancy_rate + '%');
    setKpi('statMonthlyRevenue', UI.formatCurrency(s.monthly_revenue));
    setKpi('statPortfolio',     UI.formatCurrency(s.portfolio_value));

    // Charts need financial data
    await loadCharts();
}

function setKpi(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

async function loadCharts() {
    const fin = await API.landlord.get('get_financials');
    if (fin.status !== 'success') {
        UI.showToast('Could not load financial charts', 'warning');
        return;
    }
    const d = fin.data;

    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';
    const tickColor = isDark ? '#64748b' : '#94a3b8';

    // Revenue Chart
    const revCtx = document.getElementById('revenueChart');
    if (revCtx) {
        if (revenueChart) revenueChart.destroy();
        revenueChart = new Chart(revCtx, {
            type: 'bar',
            data: {
                labels: months,
                datasets: [
                    { label:'Revenue', data: d.monthly_revenue, backgroundColor:'#4f46e5', borderRadius:6, borderSkipped:false },
                    { label:'Costs',   data: d.monthly_costs,   backgroundColor:'#e2e8f0', borderRadius:6, borderSkipped:false },
                ]
            },
            options: {
                responsive:true, maintainAspectRatio:false,
                plugins: {
                    legend:{ position:'bottom', labels:{ usePointStyle:true, padding:20, font:{family:'Inter',size:12} } },
                    tooltip:{ backgroundColor:'#0f172a', titleFont:{family:'Inter'}, bodyFont:{family:'Inter'}, padding:12, cornerRadius:8,
                        callbacks:{ label: c => ' $' + c.parsed.y.toLocaleString() }
                    }
                },
                scales: {
                    x:{ grid:{display:false}, ticks:{font:{family:'Inter',size:11}, color:tickColor} },
                    y:{ grid:{color:gridColor}, ticks:{font:{family:'Inter',size:11}, color:tickColor, callback:v=>'$'+v.toLocaleString()} }
                }
            }
        });
    }

    // Portfolio Chart — load analytics
    const ana = await API.landlord.get('get_analytics');
    const portCtx = document.getElementById('portfolioChart');
    if (portCtx && ana.status === 'success') {
        if (portfolioChart) portfolioChart.destroy();
        const props = ana.data.occupancy_by_property || [];
        portfolioChart = new Chart(portCtx, {
            type: 'doughnut',
            data: {
                labels: props.map(p => p.name),
                datasets:[{ data: props.map(p=>p.total_units), backgroundColor:['#4f46e5','#8b5cf6','#10b981','#f59e0b','#ef4444','#3b82f6'], borderWidth:3, borderColor:'#fff', hoverBorderColor:'#fff' }]
            },
            options: {
                responsive:true, maintainAspectRatio:false, cutout:'65%',
                plugins:{ legend:{ position:'bottom', labels:{ usePointStyle:true, padding:20, font:{family:'Inter',size:12} } } }
            }
        });
    }

    // KPIs from financials
    setKpi('statTotalRevenue', UI.formatCurrency(d.total_revenue));
    setKpi('statNOI',          UI.formatCurrency(d.noi));
}

async function loadRecentActivity() {
    const res = await API.landlord.get('get_activity');
    const list = document.getElementById('activityList');
    if (!list || res.status !== 'success') return;

    const icons = { add_property:'ph-house-line', add_unit:'ph-door', add_tenant:'ph-user-plus', record_payment:'ph-money', assign_maintenance:'ph-wrench', login:'ph-sign-in', logout:'ph-sign-out' };
    const colors = { add_property:'var(--accent-primary)', add_unit:'var(--accent-info)', add_tenant:'var(--accent-success)', record_payment:'var(--accent-success)', assign_maintenance:'var(--accent-warning)', login:'var(--text-muted)', logout:'var(--text-muted)' };

    if (!res.data.length) {
        list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:1rem">No recent activity</p>';
        return;
    }

    list.innerHTML = res.data.slice(0,8).map(a => `
        <div class="activity-item">
            <div class="activity-icon" style="color:${colors[a.action]||'var(--accent-primary)'}">
                <i class="ph ${icons[a.action]||'ph-clock'}"></i>
            </div>
            <div class="activity-content">
                <div class="activity-title">${formatAction(a.action)}</div>
                <div class="activity-desc">${a.description || ''}</div>
                <div class="activity-time">${UI.timeAgo(a.created_at)}</div>
            </div>
        </div>
    `).join('');
}

function formatAction(action) {
    return action.replace(/_/g,' ').replace(/\b\w/g, c=>c.toUpperCase());
}

function initDateFilter() {
    const btn = document.getElementById('dateFilterBtn');
    const txt = document.getElementById('dateFilterText');
    const options = ['Last 7 Days','Last 30 Days','Last 90 Days','This Year'];
    let idx = 1;
    if (btn && txt) {
        btn.addEventListener('click', () => {
            idx = (idx + 1) % options.length;
            txt.textContent = options[idx];
            UI.showToast('Filter: ' + options[idx], 'info', 2000);
        });
    }
}

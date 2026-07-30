// ============================================================
// Financials Page — Real API v2
// ============================================================
let cashFlowChart, expenseChart;

document.addEventListener('DOMContentLoaded', async () => {
    const year = new Date().getFullYear();
    document.getElementById('yearSelect') && (document.getElementById('yearSelect').value = year);
    await loadFinancials(year);
    document.getElementById('yearSelect')?.addEventListener('change', (e) => loadFinancials(parseInt(e.target.value)));
});

async function loadFinancials(year) {
    const res = await API.landlord.get('get_financials', { year });
    if (res.status !== 'success') { UI.showToast('Failed to load financials', 'error'); return; }
    const d = res.data;

    setEl('statTotalRevenue',  UI.formatCurrency(d.total_revenue));
    setEl('statTotalCosts',    UI.formatCurrency(d.total_costs));
    setEl('statNOI',           UI.formatCurrency(d.noi));
    setEl('statOverdueCount',  d.overdue_count);
    setEl('statOverdueAmount', UI.formatCurrency(d.overdue_amount));

    renderCharts(d);
    renderTransactionsTable(d.transactions);
}

function renderCharts(d) {
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const isDark  = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridC   = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9';
    const tickC   = isDark ? '#64748b' : '#94a3b8';

    const cashCtx = document.getElementById('cashFlowChart');
    if (cashCtx) {
        if (cashFlowChart) cashFlowChart.destroy();
        cashFlowChart = new Chart(cashCtx, {
            type: 'bar',
            data: {
                labels: months,
                datasets: [
                    { label:'Revenue', data:d.monthly_revenue, backgroundColor:'#10b981', borderRadius:5, borderSkipped:false },
                    { label:'Costs',   data:d.monthly_costs,   backgroundColor:'#ef4444', borderRadius:5, borderSkipped:false },
                ]
            },
            options: {
                responsive:true, maintainAspectRatio:false,
                plugins:{
                    legend:{ position:'bottom', labels:{usePointStyle:true,padding:20,font:{family:'Inter'}} },
                    tooltip:{ backgroundColor:'#0f172a', padding:12, cornerRadius:8, callbacks:{label:c=>' '+UI.formatCurrency(c.parsed.y)} }
                },
                scales:{
                    x:{ grid:{display:false}, ticks:{color:tickC,font:{family:'Inter',size:11}} },
                    y:{ grid:{color:gridC}, ticks:{color:tickC,font:{family:'Inter',size:11},callback:v=>'$'+v.toLocaleString()} }
                }
            }
        });
    }

    // NOI trend line
    const noiCtx = document.getElementById('noiChart');
    if (noiCtx) {
        const noii = d.monthly_revenue.map((r,i) => r - (d.monthly_costs[i]||0));
        if (window._noiChart) window._noiChart.destroy();
        window._noiChart = new Chart(noiCtx, {
            type: 'line',
            data: {
                labels: months,
                datasets: [{ label:'Net Operating Income', data:noii, borderColor:'#4f46e5', backgroundColor:'rgba(79,70,229,0.1)', fill:true, tension:0.4, pointBackgroundColor:'#4f46e5', pointRadius:4 }]
            },
            options: {
                responsive:true, maintainAspectRatio:false,
                plugins:{ legend:{display:false}, tooltip:{backgroundColor:'#0f172a',padding:12,cornerRadius:8,callbacks:{label:c=>' '+UI.formatCurrency(c.parsed.y)}} },
                scales:{
                    x:{grid:{display:false},ticks:{color:tickC,font:{family:'Inter',size:11}}},
                    y:{grid:{color:gridC},ticks:{color:tickC,font:{family:'Inter',size:11},callback:v=>'$'+v.toLocaleString()}}
                }
            }
        });
    }
}

function renderTransactionsTable(transactions) {
    const tbody = document.querySelector('#transactionsTable tbody');
    if (!tbody) return;
    if (!transactions?.length) { tbody.innerHTML = UI.emptyState(7,'No transactions found'); return; }
    tbody.innerHTML = transactions.map(t => `
        <tr>
            <td style="color:var(--text-muted);font-size:0.8rem">#${t.id}</td>
            <td>${UI.formatDate(t.paid_date)}</td>
            <td>
                <div style="font-weight:600">${t.tenant_name}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">Unit ${t.unit_number} · ${t.property_name}</div>
            </td>
            <td>${t.payment_type}</td>
            <td style="font-weight:700;color:var(--accent-success)">${UI.formatCurrency(t.amount)}</td>
            <td>${t.payment_method}</td>
            <td>${UI.statusBadge(t.status)}</td>
        </tr>
    `).join('');
}

function setEl(id, val) { const e = document.getElementById(id); if(e) e.textContent = val; }

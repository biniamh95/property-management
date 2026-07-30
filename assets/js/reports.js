// ============================================================
// Reports Page — Real CSV Export v2
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('exportFinancial')?.addEventListener('click',  () => exportReport('financial'));
    document.getElementById('exportTenants')?.addEventListener('click',    () => exportReport('tenants'));
    document.getElementById('exportMaintenance')?.addEventListener('click',() => exportReport('maintenance'));
    document.getElementById('exportProperties')?.addEventListener('click', () => exportReport('properties'));
});

async function exportReport(type) {
    const btn = document.getElementById('export' + type.charAt(0).toUpperCase() + type.slice(1));
    UI.setLoading(btn, true);

    const res = await API.landlord.get('get_report_data', { type });
    UI.setLoading(btn, false);

    if (res.status !== 'success' || !res.data?.length) {
        UI.showToast('No data to export', 'warning'); return;
    }

    const csv    = convertToCSV(res.data);
    const blob   = new Blob([csv], { type: 'text/csv' });
    const url    = URL.createObjectURL(blob);
    const a      = document.createElement('a');
    a.href       = url;
    a.download   = `apexasset_${type}_report_${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    UI.showToast(`${type} report exported (${res.data.length} rows)`, 'success');
    addExportHistory(type, res.data.length);
}

function convertToCSV(data) {
    if (!data.length) return '';
    const headers = Object.keys(data[0]);
    const rows = data.map(row =>
        headers.map(h => {
            const val = row[h] ?? '';
            return typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))
                ? '"' + val.replace(/"/g, '""') + '"'
                : val;
        }).join(',')
    );
    return [headers.join(','), ...rows].join('\n');
}

function addExportHistory(type, rows) {
    const tbody = document.querySelector('#exportHistoryTable tbody');
    if (!tbody) return;
    const empty = tbody.querySelector('[colspan]');
    if (empty) tbody.innerHTML = '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td>${type.charAt(0).toUpperCase()+type.slice(1)} Report</td>
        <td>CSV</td>
        <td>${rows} rows</td>
        <td>${new Date().toLocaleString()}</td>
        <td><span class="badge badge-success">Exported</span></td>
    `;
    tbody.insertBefore(tr, tbody.firstChild);
}

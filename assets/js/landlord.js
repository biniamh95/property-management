// ============================================================
// ApexAsset — Landlord Core v2 (Real API, no localStorage)
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    // Auth guard — every landlord page requires this
    const user = await requireAuth('landlord');
    if (!user) return;

    const nameEl = document.getElementById('userNameDisplay');
    if (nameEl) nameEl.textContent = user.name;
});

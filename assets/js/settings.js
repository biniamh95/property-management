// ============================================================
// Settings Page — Real API v2
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    await loadCurrentProfile();
    initProfileForm();
    initPasswordForm();
    initTabNav();
});

async function loadCurrentProfile() {
    const auth = await API.checkAuth();
    if (!auth.authenticated) return;
    const u = auth.user;
    const nameField  = document.getElementById('settingsName');
    const emailField = document.getElementById('settingsEmail');
    if (nameField)  nameField.value  = u.name;
    if (emailField) emailField.value = u.email;
}

function initProfileForm() {
    const form = document.getElementById('profileForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res  = await API.landlord.post('update_profile', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Profile updated successfully!', 'success');
        } else {
            UI.showToast(res.message || 'Update failed', 'error');
        }
    });
}

function initPasswordForm() {
    const form = document.getElementById('passwordForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newPw  = form.querySelector('[name=new_password]').value;
        const confPw = form.querySelector('[name=confirm_password]').value;
        if (newPw !== confPw) { UI.showToast('Passwords do not match', 'error'); return; }
        if (newPw.length < 8) { UI.showToast('Password must be at least 8 characters', 'warning'); return; }
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);
        const data = Object.fromEntries(new FormData(form).entries());
        const res  = await API.landlord.post('change_password', data);
        UI.setLoading(btn, false);
        if (res.status === 'success') {
            UI.showToast('Password changed!', 'success');
            form.reset();
        } else {
            UI.showToast(res.message || 'Failed', 'error');
        }
    });
}

function initTabNav() {
    const tabs   = document.querySelectorAll('.settings-tab');
    const panels = document.querySelectorAll('.settings-panel');

    // Remove all inline display styles so CSS class controls visibility
    panels.forEach(p => p.style.removeProperty('display'));

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => {
                t.classList.remove('active');
                t.style.background = '';
                t.style.color = '';
            });
            panels.forEach(p => p.classList.remove('active'));

            tab.classList.add('active');
            tab.style.background = 'var(--accent-primary-light)';
            tab.style.color = 'var(--accent-primary)';

            const target = document.getElementById(tab.dataset.target);
            if (target) target.classList.add('active');
        });
    });

    // Activate first tab
    tabs[0]?.click();
}

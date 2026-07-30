// ============================================================
// ApexAsset — Auth (Login + Register) v2
// ============================================================
document.addEventListener('DOMContentLoaded', async () => {
    // If already logged in, redirect away from auth pages
    const auth = await API.checkAuth();
    if (auth.authenticated) {
        const map = {
            admin:    'pages/admin_dashboard.html',
            landlord: 'pages/overview.html',
            tenant:   'pages/tenant_dashboard.html',
            service:  'pages/service_dashboard.html',
        };
        window.location.href = map[auth.user.role] || 'pages/overview.html';
        return;
    }

    // Wire whichever form exists on the current page
    initLoginForm();
    initRegisterForm();
});

// ── Login ─────────────────────────────────────────────────────
function initLoginForm() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('[type=submit]');
        UI.setLoading(btn, true);

        const res = await API.post('/api/auth_login.php', {
            email:    form.querySelector('[name=email]').value.trim(),
            password: form.querySelector('[name=password]').value,
        });

        UI.setLoading(btn, false);

        if (res.status === 'success') {
            UI.showToast('Welcome back, ' + res.user.name + '!', 'success', 2000);
            setTimeout(() => { window.location.href = res.redirect; }, 600);
        } else {
            UI.showToast(res.message || 'Invalid email or password', 'error');
            // Shake the form card
            form.closest('.auth-card')?.classList.add('shake');
            setTimeout(() => form.closest('.auth-card')?.classList.remove('shake'), 500);
        }
    });
}

// ── Register ──────────────────────────────────────────────────
function initRegisterForm() {
    const form = document.getElementById('registerForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn   = form.querySelector('[type=submit]');
        const pw    = form.querySelector('[name=password]').value;
        const cpw   = form.querySelector('[name=confirm_password]')?.value;

        if (cpw !== undefined && pw !== cpw) {
            UI.showToast('Passwords do not match', 'error'); return;
        }
        if (pw.length < 8) {
            UI.showToast('Password must be at least 8 characters', 'warning'); return;
        }

        UI.setLoading(btn, true);

        const res = await API.post('/api/auth_register.php', {
            name:     form.querySelector('[name=name]').value.trim(),
            email:    form.querySelector('[name=email]').value.trim(),
            password: pw,
            role:     form.querySelector('[name=role]').value,
            phone:    form.querySelector('[name=phone]')?.value.trim() || '',
        });

        UI.setLoading(btn, false);

        if (res.status === 'success') {
            UI.showToast('Account created! Redirecting…', 'success', 2000);
            setTimeout(() => { window.location.href = res.redirect; }, 700);
        } else {
            UI.showToast(res.message || 'Registration failed', 'error');
        }
    });
}

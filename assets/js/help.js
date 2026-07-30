// ============================================================
// Help Center — v2
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
    initFAQ();
    initHelpSearch();
    initSupportForm();
    initCategoryCards();
});

// ── FAQ Accordion ─────────────────────────────────────────────
function initFAQ() {
    document.querySelectorAll('.faq-question').forEach(q => {
        q.addEventListener('click', () => {
            const item = q.closest('.faq-item');
            const isOpen = item.classList.contains('open');
            // Close all
            document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
            // Open clicked if it was closed
            if (!isOpen) item.classList.add('open');
        });
    });
    // Open first one by default
    document.querySelector('.faq-item')?.classList.add('open');
}

// ── Help Search ───────────────────────────────────────────────
function initHelpSearch() {
    const input = document.querySelector('.help-search-input');
    if (!input) return;
    input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const q = input.value.trim().toLowerCase();
        if (!q) return;

        let found = 0;
        document.querySelectorAll('.faq-item').forEach(item => {
            const text = item.textContent.toLowerCase();
            if (text.includes(q)) {
                item.style.display = '';
                item.classList.add('open');
                found++;
            } else {
                item.style.display = 'none';
            }
        });

        if (found === 0) {
            UI.showToast(`No FAQ results for "${input.value}"`, 'warning');
            document.querySelectorAll('.faq-item').forEach(i => i.style.display = '');
        } else {
            UI.showToast(`Found ${found} result${found !== 1 ? 's' : ''}`, 'success', 2500);
        }
        input.value = '';
    });
}

// ── Category Cards ────────────────────────────────────────────
function initCategoryCards() {
    const catMap = {
        'Getting Started':   ['getting started', 'setup', 'first'],
        'Billing & Payments': ['billing', 'payment', 'invoice', 'pay'],
        'Maintenance':       ['maintenance', 'work order', 'repair', 'urgent'],
        'Reports & Data':    ['export', 'report', 'data', 'csv'],
    };

    document.querySelectorAll('.help-category-card').forEach(card => {
        card.addEventListener('click', () => {
            const title = card.querySelector('h3')?.textContent || '';
            const keywords = catMap[title] || [];
            if (!keywords.length) return;

            let found = 0;
            document.querySelectorAll('.faq-item').forEach(item => {
                const text = item.textContent.toLowerCase();
                const match = keywords.some(k => text.includes(k));
                item.style.display = match ? '' : 'none';
                if (match) { item.classList.add('open'); found++; }
                else item.classList.remove('open');
            });

            if (found === 0) {
                document.querySelectorAll('.faq-item').forEach(i => { i.style.display = ''; });
                UI.showToast('Showing all FAQ items', 'info', 2000);
            }

            // Scroll to FAQ section
            document.querySelector('.faq-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });
}

// ── Support Form ──────────────────────────────────────────────
function initSupportForm() {
    const form = document.getElementById('supportForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn  = form.querySelector('[type=submit]');
        const topic = form.querySelector('select')?.value;
        const msg   = form.querySelector('textarea')?.value;
        if (!topic || !msg) { UI.showToast('Please fill in all fields', 'warning'); return; }

        UI.setLoading(btn, true);
        // Simulate ticket submission (no backend endpoint needed — UI-only)
        await new Promise(r => setTimeout(r, 900));
        UI.setLoading(btn, false);

        form.reset();
        UI.showToast('Support ticket submitted! We\'ll get back to you within 24 hours.', 'success', 6000);
    });
}

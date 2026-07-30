// ============================================================
// Messaging System — Real API v2
// ============================================================
let currentContactId  = null;
let currentContactName = '';
let currentUserId     = null;
let pollInterval      = null;

async function initMessages() {
    const auth = await API.checkAuth();
    if (!auth.authenticated) return;
    currentUserId = auth.user.id;

    await loadContacts();

    const form = document.getElementById('sendMessageForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentContactId) { UI.showToast('Select a contact first', 'warning'); return; }
            const input = document.getElementById('messageInput');
            const msg   = input.value.trim();
            if (!msg) return;

            const res = await API.messages.send({ receiver_id: currentContactId, message: msg });
            if (res.status === 'success') {
                input.value = '';
                await loadMessages(currentContactId);
            }
        });
    }

    // Poll for new messages every 8 seconds
    if (pollInterval) clearInterval(pollInterval);
    pollInterval = setInterval(async () => {
        if (currentContactId) await loadMessages(currentContactId, true);
    }, 8000);
}

async function loadContacts() {
    const res = await API.messages.getContacts();
    const contactList = document.getElementById('contactList');
    if (!contactList || res.status !== 'success') return;

    if (!res.data.length) {
        contactList.innerHTML = '<div style="padding:1.5rem;text-align:center;color:var(--text-muted);font-size:0.85rem">No contacts yet</div>';
        return;
    }

    contactList.innerHTML = res.data.map(c => `
        <div class="contact-item" data-id="${c.id}" onclick="selectContact(${c.id}, '${escapeHtml(c.name)}')">
            <div class="contact-avatar">${c.name[0].toUpperCase()}</div>
            <div class="contact-info">
                <div class="contact-name">${c.name}</div>
                <div class="contact-role">${c.role}</div>
            </div>
            ${c.unread > 0 ? `<span class="contact-unread">${c.unread}</span>` : ''}
        </div>
    `).join('');
}

async function selectContact(id, name) {
    currentContactId   = id;
    currentContactName = name;

    document.querySelectorAll('.contact-item').forEach(el => el.classList.remove('active'));
    document.querySelector(`.contact-item[data-id="${id}"]`)?.classList.add('active');

    const title = document.getElementById('chatTitle');
    if (title) title.textContent = name;

    // Remove unread badge
    const badge = document.querySelector(`.contact-item[data-id="${id}"] .contact-unread`);
    if (badge) badge.remove();

    await loadMessages(id);
}

async function loadMessages(contactId, silent = false) {
    const res = await API.messages.getMessages(contactId);
    if (res.status !== 'success') return;

    const container = document.getElementById('chatMessages');
    if (!container) return;

    // Check if already at bottom before re-render
    const wasAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 60;

    container.innerHTML = res.data.length
        ? res.data.map(m => `
            <div class="message-bubble ${m.sender_id == currentUserId ? 'message-sent' : 'message-received'}">
                <div class="message-text">${escapeHtml(m.message)}</div>
                <div class="message-time">${UI.timeAgo(m.created_at)}</div>
            </div>
          `).join('')
        : '<div style="text-align:center;padding:3rem;color:var(--text-muted);font-size:0.875rem">No messages yet. Say hello!</div>';

    if (!silent || wasAtBottom) {
        container.scrollTop = container.scrollHeight;
    }
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
}

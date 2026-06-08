const API = '/api';
let token = localStorage.getItem('token');
let currentConversationId = null;
let selectedFile = null;

async function apiFetch(url, options = {}) {
  const headers = options.headers || {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    localStorage.removeItem('token');
    token = null;
    showPage('auth');
    throw new Error('Session expired');
  }
  return res;
}

function showPage(page) {
  document.getElementById('auth-page').style.display = page === 'auth' ? 'flex' : 'none';
  document.getElementById('chat-page').style.display = page === 'chat' ? 'flex' : 'none';
}

function showAuthError(msg) {
  alert(msg);
}

function initEventListeners() {
  const showRegister = document.getElementById('show-register');
  const showLogin = document.getElementById('show-login');
  const loginForm = document.getElementById('login-form-element');
  const registerForm = document.getElementById('register-form-element');
  const logoutBtn = document.getElementById('logout-btn');

  if (!showRegister || !showLogin || !loginForm || !registerForm || !logoutBtn) return;

  showRegister.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('login-form').style.display = 'none';
    document.getElementById('register-form').style.display = 'block';
  });

  showLogin.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('register-form').style.display = 'none';
    document.getElementById('login-form').style.display = 'block';
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    try {
      const res = await fetch(`${API}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) {
        showAuthError(data.error || 'Login failed');
        return;
      }
      token = data.token;
      localStorage.setItem('token', token);
      document.getElementById('username-display').textContent = data.user.username;
      showPage('chat');
      loadConversations();
    } catch (err) {
      showAuthError('Login failed: ' + err.message);
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('register-username').value.trim();
    const password = document.getElementById('register-password').value;
    try {
      const res = await fetch(`${API}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) {
        showAuthError(data.error || 'Registration failed');
        return;
      }
      token = data.token;
      localStorage.setItem('token', token);
      document.getElementById('username-display').textContent = data.user.username;
      showPage('chat');
      loadConversations();
    } catch (err) {
      showAuthError('Registration failed: ' + err.message);
    }
  });

  logoutBtn.addEventListener('click', async () => {
    try {
      await apiFetch(`${API}/logout`, { method: 'POST' });
    } catch (e) {}
    localStorage.removeItem('token');
    token = null;
    showPage('auth');
    document.getElementById('login-form').style.display = 'block';
    document.getElementById('register-form').style.display = 'none';
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initEventListeners);
} else {
  initEventListeners();
}

// Check auth on load
if (token) {
  apiFetch(`${API}/me`)
    .then(res => res.json())
    .then(data => {
      if (data.user) {
        document.getElementById('username-display').textContent = data.user.username;
        showPage('chat');
        loadConversations();
      } else {
        localStorage.removeItem('token');
        token = null;
        showPage('auth');
      }
    })
    .catch(() => {
      localStorage.removeItem('token');
      token = null;
      showPage('auth');
    });
} else {
  showPage('auth');
}

// Conversations
async function loadConversations() {
  try {
    const res = await apiFetch(`${API}/conversations`);
    const data = await res.json();
    renderConversations(data.conversations);
  } catch (e) {
    console.error('Failed to load conversations', e);
  }
}

function renderConversations(conversations) {
  const list = document.getElementById('conversation-list');
  list.innerHTML = '';
  conversations.forEach(conv => {
    const item = document.createElement('div');
    item.className = 'conversation-item' + (conv.id === currentConversationId ? ' active' : '');
    item.dataset.id = conv.id;

    const title = document.createElement('span');
    title.className = 'conversation-title';
    title.textContent = conv.title;
    item.appendChild(title);

    const delBtn = document.createElement('button');
    delBtn.className = 'conversation-delete';
    delBtn.textContent = '×';
    delBtn.title = 'Hapus percakapan';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm('Hapus percakapan ini?')) {
        await deleteConversation(conv.id);
      }
    });
    item.appendChild(delBtn);

    item.addEventListener('click', () => selectConversation(conv.id));
    list.appendChild(item);
  });
}

async function selectConversation(id) {
  currentConversationId = id;
  document.querySelectorAll('.conversation-item').forEach(el => {
    el.classList.toggle('active', el.dataset.id === id);
  });
  document.getElementById('no-conversation').style.display = 'none';
  document.getElementById('chat-view').style.display = 'flex';
  document.getElementById('message-input').disabled = false;
  document.getElementById('send-btn').disabled = false;
  document.getElementById('message-input').focus();
  await loadMessages(id);
}

function showChatView() {
  document.getElementById('no-conversation').style.display = 'none';
  document.getElementById('chat-view').style.display = 'flex';
}

// New Chat
document.getElementById('new-chat-btn')?.addEventListener('click', async () => {
  try {
    const res = await apiFetch(`${API}/conversations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    const data = await res.json();
    await loadConversations();
    await selectConversation(data.conversation.id);
    document.getElementById('chat-messages').innerHTML = '';
    document.getElementById('chat-title').textContent = data.conversation.title;
  } catch (e) {
    console.error('Failed to create conversation', e);
  }
});

async function deleteConversation(id) {
  try {
    await apiFetch(`${API}/conversations/${id}`, { method: 'DELETE' });
    if (currentConversationId === id) {
      currentConversationId = null;
      document.getElementById('chat-view').style.display = 'none';
      document.getElementById('no-conversation').style.display = 'flex';
    }
    await loadConversations();
  } catch (e) {
    console.error('Failed to delete conversation', e);
  }
}

// Messages
async function loadMessages(conversationId) {
  try {
    const res = await apiFetch(`${API}/conversations/${conversationId}/messages`);
    const data = await res.json();
    const conv = document.querySelector(`.conversation-item[data-id="${conversationId}"]`);
    const title = conv ? conv.querySelector('.conversation-title').textContent : 'Chat';
    document.getElementById('chat-title').textContent = title;
    renderMessages(data.messages);
  } catch (e) {
    console.error('Failed to load messages', e);
  }
}

function renderMessages(messages) {
  const container = document.getElementById('chat-messages');
  container.innerHTML = '';
  messages.forEach(msg => appendMessage(msg.role, msg.content, msg.file_data, msg.file_mime_type));
  container.scrollTop = container.scrollHeight;
}

function renderMarkdown(text) {
  if (!text) return '';
  const mermaidBlocks = [];
  text = text.replace(/```mermaid\n?([\s\S]*?)```/g, (_, code) => {
    mermaidBlocks.push(code);
    return `%%MERMAID_${mermaidBlocks.length - 1}%%`;
  });
  const codeBlocks = [];
  text = text.replace(/```([\s\S]*?)```/g, (_, code) => {
    codeBlocks.push(code);
    return `%%CODE_${codeBlocks.length - 1}%%`;
  });
  const inlineCodes = [];
  text = text.replace(/`([^`]+)`/g, (_, code) => {
    inlineCodes.push(code);
    return `%%INLINE_${inlineCodes.length - 1}%%`;
  });

  let html = text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^---$/gm, '<hr>')
    .replace(/^[\*\-] (.+)$/gm, '<li>$1</li>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>')
    .replace(/\n/g, '<br>');

  html = html.replace(/((?:<li>.*?<\/li>\s*)+)/g, '<ul>$1</ul>');
  html = html.replace(/%%MERMAID_(\d+)%%/g, (_, i) => `<div class="mermaid">${mermaidBlocks[i]}</div>`);
  html = html.replace(/%%CODE_(\d+)%%/g, (_, i) => `<code><pre>${codeBlocks[i]}</pre></code>`);
  html = html.replace(/%%INLINE_(\d+)%%/g, (_, i) => `<code>${inlineCodes[i]}</code>`);
  return html;
}

function renderMermaid(container) {
  if (typeof mermaid !== 'undefined') {
    if (!mermaid._initialized) { mermaid.initialize({ startOnLoad: false }); mermaid._initialized = true; }
    mermaid.run({ nodes: container.querySelectorAll('.mermaid') }).catch(() => {});
  }
}

function appendMessage(role, text, fileData, fileMimeType) {
  const container = document.getElementById('chat-messages');
  const row = document.createElement('div');
  row.className = `message-row ${role}`;

  const bubble = document.createElement('div');
  let msgClass = `message ${role}`;
  if (role === 'model' && text && text.startsWith('⚠️')) {
    msgClass += ' error';
  }
  bubble.className = msgClass;

  let textEl;
  if (text) {
    textEl = document.createElement('div');
    textEl.innerHTML = renderMarkdown(text);
    bubble.appendChild(textEl);
  }

  if (fileData && fileMimeType) {
    if (fileMimeType.startsWith('image/')) {
      const img = document.createElement('img');
      img.src = `data:${fileMimeType};base64,${fileData}`;
      img.alt = 'Uploaded image';
      bubble.appendChild(img);
    } else {
      const info = document.createElement('div');
      info.className = 'file-info';
      const ext = fileMimeType.split('/').pop() || 'file';
      info.textContent = `📎 ${fileMimeType} file`;
      bubble.appendChild(info);
    }
  }

  row.appendChild(bubble);
  container.appendChild(row);
  container.scrollTop = container.scrollHeight;
  if (text) renderMermaid(textEl);
  return bubble;
}

// Send message
document.getElementById('message-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentConversationId) return;

  const text = document.getElementById('message-input').value.trim();
  const file = selectedFile;

  if (!text && !file) return;

  const formData = new FormData();
  if (text) formData.append('text', text);
  if (file) formData.append('file', file);

  appendMessage('user', text, file ? await fileToBase64(file) : null, file ? file.type : null);

  document.getElementById('message-input').value = '';
  document.getElementById('file-input').value = '';
  document.getElementById('file-name').textContent = '';
  selectedFile = null;
  setLoading(true);

  const thinkingBubble = appendMessage('model', 'Thinking...');
  thinkingBubble.classList.add('thinking');

  try {
    const res = await apiFetch(`${API}/conversations/${currentConversationId}/messages`, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to send message');
    }
    const data = await res.json();
    thinkingBubble.remove();
    appendMessage('model', data.modelMessage.content, data.modelMessage.file_data, data.modelMessage.file_mime_type);
    updateConversationTitle(currentConversationId, text || '(file)');
  } catch (err) {
    thinkingBubble.innerHTML = '⚠️ Gagal terhubung ke server. Periksa koneksi Anda dan coba lagi.';
    thinkingBubble.classList.remove('thinking');
  } finally {
    setLoading(false);
  }
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function setLoading(loading) {
  document.getElementById('message-input').disabled = loading;
  document.getElementById('send-btn').disabled = loading;
  document.getElementById('send-btn').textContent = loading ? 'Mengirim...' : 'Kirim';
}

function updateConversationTitle(id, text) {
  const conv = document.querySelector(`.conversation-item[data-id="${id}"]`);
  if (conv) {
    const title = conv.querySelector('.conversation-title');
    if (title.textContent === 'New Chat' && text) {
      const newTitle = text.length > 50 ? text.substring(0, 50) + '...' : text;
      title.textContent = newTitle;
      document.getElementById('chat-title').textContent = newTitle;
    }
  }
}

// File selection
document.getElementById('file-input')?.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    selectedFile = file;
    document.getElementById('file-name').textContent = file.name;
  } else {
    selectedFile = null;
    document.getElementById('file-name').textContent = '';
  }
});

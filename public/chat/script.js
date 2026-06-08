const messagesEl = document.getElementById("messages");
const inputEl = document.getElementById("input");
const sendBtn = document.getElementById("sendBtn");

let sessionId = localStorage.getItem("lisa_session_id");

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

function addMessage(text, role) {
  const div = document.createElement("div");
  div.className = `message ${role}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.innerHTML = renderMarkdown(text);
  div.appendChild(bubble);
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  renderMermaid(div);
}

async function sendMessage() {
  const text = inputEl.value.trim();
  if (!text) return;

  addMessage(text, "user");
  inputEl.value = "";
  sendBtn.disabled = true;
  sendBtn.textContent = "...";

  try {
    const res = await fetch("/api/chat/warga", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, session_id: sessionId }),
    });
    const data = await res.json();
    sessionId = data.session_id;
    localStorage.setItem("lisa_session_id", sessionId);
    addMessage(data.reply, "bot");
  } catch {
    addMessage("Maaf, terjadi kesalahan. Silakan coba lagi.", "bot");
  } finally {
    sendBtn.disabled = false;
    sendBtn.textContent = "Kirim";
    inputEl.focus();
  }
}

if (sendBtn) sendBtn.addEventListener("click", sendMessage);
if (inputEl) inputEl.addEventListener("keypress", (e) => { if (e.key === "Enter") sendMessage(); });

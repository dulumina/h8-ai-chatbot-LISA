const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');
const submitBtn = form.querySelector('button[type="submit"]');

let conversationHistory = [];

form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  appendMessage('user', userMessage);
  input.value = '';

  conversationHistory.push({ role: 'user', text: userMessage });

  const thinkingElement = appendMessage('bot', 'Thinking...');

  setLoadingState(true);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation: conversationHistory })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data && data.result) {
      thinkingElement.textContent = data.result;
      conversationHistory.push({ role: 'model', text: data.result });
    } else {
      thinkingElement.textContent = 'Sorry, no response received.';
      conversationHistory.pop();
    }
  } catch (error) {
    console.error('Chat error:', error);
    thinkingElement.textContent = 'Failed to get response from server.';
    conversationHistory.pop();
  } finally {
    setLoadingState(false);
    chatBox.scrollTop = chatBox.scrollHeight;
    input.focus();
  }
});

function appendMessage(sender, text) {
  const row = document.createElement('div');
  row.style.clear = 'both';
  row.style.display = 'block';
  row.style.width = '100%';

  const msg = document.createElement('div');
  msg.classList.add('message', sender);
  msg.textContent = text;

  row.appendChild(msg);
  chatBox.appendChild(row);
  chatBox.scrollTop = chatBox.scrollHeight;

  return msg;
}

function setLoadingState(isLoading) {
  input.disabled = isLoading;
  if (submitBtn) {
    submitBtn.disabled = isLoading;
    submitBtn.textContent = isLoading ? 'Sending...' : 'Send';
  }
}

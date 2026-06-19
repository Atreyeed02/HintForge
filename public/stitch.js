/* ── Stitch MCP Dashboard — Frontend Logic ───────────────
   Calls /api/chat on the same Express server (server.js).
   API key never touches the browser.
─────────────────────────────────────────────────────── */

const API_CHAT   = '/api/chat';
const API_HEALTH = '/api/health';

let conversationHistory = [];
let isLoading           = false;
const toolsLogged       = new Set();

const messagesEl = document.getElementById('messages');
const inputEl    = document.getElementById('chat-input');
const sendBtn    = document.getElementById('send-btn');
const toolLogEl  = document.getElementById('tool-log');
const connBadge  = document.getElementById('conn-badge');

/* ── Boot ───────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  checkHealth();
});

/* ── Health check ───────────────────────────────────────── */
async function checkHealth() {
  try {
    const res  = await fetch(API_HEALTH);
    const data = await res.json();
    if (data.status !== 'ok') throw new Error();
    setConnBadge(true);
  } catch {
    setConnBadge(false);
  }
}

function setConnBadge(ok) {
  if (!connBadge) return;
  if (ok) {
    connBadge.textContent = '● CONNECTED';
    connBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold border border-green-500/30 text-green-400 bg-green-500/10 font-label-caps';
  } else {
    connBadge.textContent = '● DISCONNECTED';
    connBadge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold border border-red-500/30 text-red-400 bg-red-500/10 font-label-caps';
  }
}

/* ── Event bindings ─────────────────────────────────────── */
function bindEvents() {
  sendBtn.addEventListener('click', handleSend);

  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  inputEl.addEventListener('input', () => {
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + 'px';
  });

  // All quick-action buttons (sidebar + empty state chips)
  document.querySelectorAll('.quick-action').forEach(btn => {
    btn.addEventListener('click', () => {
      const prompt = btn.dataset.prompt;
      if (prompt) sendQuick(prompt);
    });
  });
}

/* ── Quick action ───────────────────────────────────────── */
function sendQuick(text) {
  inputEl.value = text;
  handleSend();
}

/* ── Main send handler ──────────────────────────────────── */
async function handleSend() {
  const text = inputEl.value.trim();
  if (!text || isLoading) return;

  isLoading        = true;
  sendBtn.disabled = true;
  inputEl.value    = '';
  inputEl.style.height = 'auto';

  removeEmptyState();
  appendUserMessage(text);
  conversationHistory.push({ role: 'user', content: text });
  showLoader();

  try {
    const data = await callBackend(conversationHistory);

    const toolCalls   = data.content.filter(b => b.type === 'mcp_tool_use');
    const toolResults = data.content.filter(b => b.type === 'mcp_tool_result');
    const textOutput  = data.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('\n');

    const toolData = toolCalls.map((t, i) => ({
      name:   t.name,
      input:  t.input || {},
      result: toolResults[i]?.content?.[0]?.text || ''
    }));

    conversationHistory.push({ role: 'assistant', content: data.content });

    hideLoader();
    appendAssistantMessage(textOutput, toolData);

  } catch (err) {
    hideLoader();
    appendAssistantMessage('⚠ Error: ' + err.message, []);
    setConnBadge(false);
  }

  isLoading        = false;
  sendBtn.disabled = false;
  inputEl.focus();
}

/* ── Backend API call ───────────────────────────────────── */
async function callBackend(messages) {
  const res = await fetch(API_CHAT, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ messages })
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Server error HTTP ${res.status}`);
  }

  return res.json();
}

/* ── Render: user message ───────────────────────────────── */
function appendUserMessage(text) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-in flex flex-col gap-2 max-w-4xl mx-auto w-full';

  wrap.innerHTML = `
    <div class="flex items-center gap-2 text-[10px] font-label-caps text-slate-600">
      <div class="w-5 h-5 rounded bg-violet-500/20 flex items-center justify-center text-violet-400 text-[9px] font-bold">U</div>
      You
    </div>
    <div class="bg-violet-500/8 border border-violet-500/20 rounded-xl px-4 py-3 ml-7 font-body-md text-sm text-on-surface leading-relaxed" style="white-space:pre-wrap;word-break:break-word">${escHtml(text)}</div>
  `;

  messagesEl.appendChild(wrap);
  scrollBottom();
}

/* ── Render: assistant message ──────────────────────────── */
function appendAssistantMessage(text, toolData) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-in flex flex-col gap-2 max-w-4xl mx-auto w-full';

  const hdr = document.createElement('div');
  hdr.className = 'flex items-center gap-2 text-[10px] font-label-caps text-slate-600';
  hdr.innerHTML = `
    <div class="w-5 h-5 rounded bg-sky-500/20 flex items-center justify-center text-sky-400 text-[9px] font-bold">AI</div>
    Stitch Designer Assistant
  `;
  wrap.appendChild(hdr);

  // Tool cards
  toolData.forEach(t => {
    wrap.appendChild(buildToolCard(t));
    logTool(t.name);
  });

  // Text bubble
  if (text && text.trim()) {
    const bubble = document.createElement('div');
    bubble.className = 'glass-panel rounded-xl px-5 py-4 ml-7 font-body-md text-sm text-on-surface leading-relaxed';
    bubble.style.whiteSpace = 'pre-wrap';
    bubble.style.wordBreak  = 'break-word';
    bubble.textContent = text;
    wrap.appendChild(bubble);
  }

  messagesEl.appendChild(wrap);
  scrollBottom();
}

/* ── Tool card ──────────────────────────────────────────── */
function buildToolCard(tool) {
  const card = document.createElement('div');
  card.className = 'tool-card ml-7';

  // header
  const hdr = document.createElement('div');
  hdr.className = 'flex items-center gap-2 text-sky-400 text-[11px] mb-2';
  hdr.innerHTML = `<span class="material-symbols-outlined text-sm">cable</span> ${escHtml(tool.name)}`;
  card.appendChild(hdr);

  // input
  if (tool.input && Object.keys(tool.input).length) {
    const inp = document.createElement('div');
    inp.className = 'text-[11px] text-slate-500 mb-1';
    inp.textContent = 'input → ' + JSON.stringify(tool.input).slice(0, 500);
    card.appendChild(inp);
  }

  // result
  if (tool.result) {
    const res = document.createElement('div');
    res.className = 'border-l-2 border-green-500 mt-2 pl-3 text-[11px] text-slate-400 bg-green-500/5 rounded-r py-1 font-mono';
    res.style.maxHeight = '250px';
    res.style.overflow  = 'auto';
    res.style.whiteSpace = 'pre-wrap';
    res.style.wordBreak  = 'break-all';

    let formattedResult = tool.result;
    try {
      const parsed = JSON.parse(tool.result);
      formattedResult = JSON.stringify(parsed, null, 2);
    } catch (e) {
      // not JSON, keep original
    }

    res.textContent = formattedResult;
    card.appendChild(res);
  }

  return card;
}

/* ── Sidebar tool log ───────────────────────────────────── */
function logTool(name) {
  if (toolsLogged.has(name)) return;
  toolsLogged.add(name);

  const placeholder = toolLogEl.querySelector('span');
  if (placeholder) placeholder.remove();

  const item = document.createElement('div');
  item.className = 'hidden md:flex items-center gap-1.5 text-[10px] font-code-block text-green-400';
  item.innerHTML = `<span class="material-symbols-outlined text-sm" style="font-size:12px">check_circle</span> ${escHtml(name)}`;
  toolLogEl.appendChild(item);
}

/* ── Loader ─────────────────────────────────────────────── */
function showLoader() {
  const wrap = document.createElement('div');
  wrap.id = 'loader';
  wrap.className = 'msg-in flex flex-col gap-2 max-w-4xl mx-auto w-full';
  wrap.innerHTML = `
    <div class="flex items-center gap-2 text-[10px] font-label-caps text-slate-600">
      <div class="w-5 h-5 rounded bg-sky-500/20 flex items-center justify-center text-sky-400 text-[9px] font-bold">AI</div>
      Stitch Designer Assistant
    </div>
    <div class="ml-7 flex items-center gap-3 py-2">
      <div class="flex gap-1.5"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>
      <span class="text-[11px] font-code-block text-slate-600 italic">querying stitch…</span>
    </div>
  `;
  messagesEl.appendChild(wrap);
  scrollBottom();
}

function hideLoader() {
  const el = document.getElementById('loader');
  if (el) el.remove();
}

/* ── Helpers ─────────────────────────────────────────────── */
function removeEmptyState() {
  const el = document.getElementById('empty-state');
  if (el) el.remove();
}

function scrollBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;')
    .replace(/'/g,  '&#39;');
}
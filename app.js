(() => {
  const $ = (id) => document.getElementById(id);
  const STORE_KEY = 'novamind-school-project';
  const SETTINGS_KEY = 'novamind-school-settings';
  const elements = {
    chatList: $('chatList'), messageList: $('messageList'), welcomeView: $('welcomeView'),
    chatForm: $('chatForm'), promptInput: $('promptInput'), sendBtn: $('sendBtn'),
    stopBtn: $('stopBtn'), title: $('activeChatTitle'), modeBadge: $('modeBadge'),
    modelBadge: $('modelBadge'), persona: $('personaSelect'), attachment: $('fileInput'),
    attachmentPreview: $('attachmentPreview'),
  };

  let chats = load(STORE_KEY, []);
  let activeChatId = chats[0]?.id || null;
  let attachedFile = null;
  let replyTimer = null;
  let settings = load(SETTINGS_KEY, { theme: 'dark', model: 'gemini-2.5-flash', temperature: '0.7', persona: 'general', customPrompt: '' });

  function load(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value ?? fallback;
    } catch (_) { return fallback; }
  }
  function saveChats() { localStorage.setItem(STORE_KEY, JSON.stringify(chats)); }
  function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
  function activeChat() { return chats.find((chat) => chat.id === activeChatId); }
  function makeId() { return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }

  function render() {
    const chat = activeChat();
    elements.title.textContent = chat?.title || 'New Conversation';
    elements.welcomeView.classList.toggle('hidden', Boolean(chat?.messages.length));
    elements.messageList.replaceChildren();
    if (chat) chat.messages.forEach((message) => {
      const article = document.createElement('article');
      article.className = `message message-${message.role}`;
      const avatar = document.createElement('div');
      avatar.className = 'message-avatar';
      avatar.textContent = message.role === 'user' ? 'You' : 'AI';
      const body = document.createElement('div');
      body.className = 'message-body';
      const label = document.createElement('div');
      label.className = 'message-label';
      label.textContent = message.role === 'user' ? 'You' : 'NovaMind · Demo';
      const content = document.createElement('div');
      content.className = 'message-content';
      content.textContent = message.text;
      body.append(label, content);
      article.append(avatar, body);
      elements.messageList.append(article);
    });
    elements.chatList.replaceChildren();
    chats.slice().sort((a, b) => b.updatedAt - a.updatedAt).forEach((item) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `chat-item${item.id === activeChatId ? ' active' : ''}`;
      button.textContent = item.title || 'New Conversation';
      button.title = item.title || 'New Conversation';
      button.addEventListener('click', () => { activeChatId = item.id; render(); closeSidebar(); });
      li.append(button);
      elements.chatList.append(li);
    });
    elements.messageList.scrollTop = elements.messageList.scrollHeight;
  }

  function createChat() {
    const chat = { id: makeId(), title: 'New Conversation', messages: [], updatedAt: Date.now() };
    chats.unshift(chat);
    activeChatId = chat.id;
    saveChats();
    render();
    elements.promptInput.focus();
  }

  function personaLabel() {
    return elements.persona.options[elements.persona.selectedIndex]?.text || 'General Assistant';
  }
  function demoReply(prompt) {
    const text = prompt.toLowerCase();
    const mode = elements.persona.value;
    if (/\b(hello|hi|hey)\b/.test(text)) return 'Hello! I’m NovaMind, a school-project demo chatbot. Ask me a question and I’ll do my best to help.';
    if (/photosynthesis/.test(text)) return 'Photosynthesis is how plants make their own food.\n\n1. Leaves take in sunlight.\n2. Roots absorb water from the soil.\n3. Leaves take in carbon dioxide from the air.\n4. Using light energy, the plant turns water and carbon dioxide into glucose (sugar) and releases oxygen.\n\nIn short: light + water + carbon dioxide → sugar + oxygen.';
    if (/\b(api|fetch|javascript)\b/.test(text)) return 'An API is like a restaurant: you (the app) place an order, the waiter (the API) takes it to the kitchen (a service), and brings back the result. In JavaScript, fetch() can request data from an API:\n\nfetch("https://example.com/data")\n  .then(response => response.json())\n  .then(data => console.log(data));\n\nThis is an example only; this demo does not make live API requests.';
    if (/\b(algebra|quiz|equation|math)\b/.test(text)) return 'Here are three practice questions. Try them before checking your work:\n\n1. Solve: 3x + 5 = 20\n2. Solve: 2(y - 4) = 10\n3. If 5a = 35, what is a?\n\nReply with your answers and I can help explain the steps.';
    if (/\b(essay|outline|writing|paragraph)\b/.test(text)) return 'Here’s a simple five-paragraph essay outline:\n\n1. Introduction: introduce the topic and state your thesis.\n2. Body paragraph 1: explain a key benefit, with an example.\n3. Body paragraph 2: discuss another benefit or opportunity.\n4. Body paragraph 3: consider a risk and how to address it.\n5. Conclusion: summarize your points and restate the thesis in fresh words.\n\nAdd evidence from reliable sources and use your own words.';
    if (mode === 'tutor') return 'Let’s work through this like a study tutor. First, identify the main idea and what you already know. Break the question into smaller steps, then check each step. If you share the specific subject or problem, I can give a more focused explanation.\n\nThis is a built-in demo reply, not a live AI response.';
    if (mode === 'coder') return 'A good way to debug is to reproduce the issue, read the exact error, and isolate the smallest piece of code that causes it. Check variable names, input types, and edge cases first. Share a code snippet and the error message for more targeted help.\n\nThis is a built-in demo reply, not a live AI response.';
    if (mode === 'writer') return 'Start by deciding your main point, then organize supporting ideas into a clear beginning, middle, and end. Use specific examples, and revise once for structure and once for grammar. If you share your topic or draft, I can help you plan improvements.\n\nThis is a built-in demo reply, not a live AI response.';
    return 'That’s a great question to explore. This school-project version uses built-in sample replies, so it can’t generate a live answer yet. Try one of the example prompts, or add a Gemini API integration to connect it to a real AI service.';
  }

  function sendMessage(text) {
    const prompt = text.trim();
    if (!prompt && !attachedFile) return;
    if (!activeChat()) createChat();
    const chat = activeChat();
    let message = prompt;
    if (attachedFile) message += `${message ? '\n\n' : ''}[Attached: ${attachedFile.name}]${attachedFile.text ? `\n${attachedFile.text}` : ''}`;
    chat.messages.push({ role: 'user', text: message });
    if (chat.messages.length === 1) chat.title = (prompt || attachedFile.name).slice(0, 42) || 'New Conversation';
    chat.updatedAt = Date.now();
    const reply = demoReply(prompt || 'Please help me with this attachment.');
    attachedFile = null;
    elements.attachment.value = '';
    elements.attachmentPreview.classList.add('hidden');
    elements.attachmentPreview.replaceChildren();
    elements.promptInput.value = '';
    elements.promptInput.style.height = 'auto';
    elements.sendBtn.disabled = true;
    elements.stopBtn.classList.remove('hidden');
    saveChats();
    render();
    replyTimer = setTimeout(() => {
      const latest = activeChat();
      if (latest) {
        latest.messages.push({ role: 'assistant', text: reply });
        latest.updatedAt = Date.now();
        saveChats();
      }
      replyTimer = null;
      elements.sendBtn.disabled = false;
      elements.stopBtn.classList.add('hidden');
      render();
    }, 450);
  }

  elements.chatForm.addEventListener('submit', (event) => { event.preventDefault(); sendMessage(elements.promptInput.value); });
  elements.promptInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); elements.chatForm.requestSubmit(); }
  });
  elements.promptInput.addEventListener('input', () => {
    elements.promptInput.style.height = 'auto';
    elements.promptInput.style.height = `${Math.min(elements.promptInput.scrollHeight, 180)}px`;
  });
  $('newChatBtn').addEventListener('click', createChat);
  $('clearAllBtn').addEventListener('click', () => {
    if (!chats.length || !window.confirm('Delete all saved chats?')) return;
    chats = []; activeChatId = null; saveChats(); render();
  });
  document.querySelectorAll('.starter-card').forEach((button) => button.addEventListener('click', () => sendMessage(button.dataset.prompt || '')));
  $('stopBtn').addEventListener('click', () => {
    if (replyTimer) clearTimeout(replyTimer);
    replyTimer = null; elements.sendBtn.disabled = false; elements.stopBtn.classList.add('hidden');
  });

  function showAttachment(file) {
    attachedFile = { name: file.name, text: '' };
    elements.attachmentPreview.replaceChildren();
    const label = document.createElement('span');
    label.textContent = `Attached: ${file.name}`;
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'text-btn'; remove.textContent = 'Remove';
    remove.addEventListener('click', () => { attachedFile = null; elements.attachment.value = ''; elements.attachmentPreview.classList.add('hidden'); });
    elements.attachmentPreview.append(label, remove);
    elements.attachmentPreview.classList.remove('hidden');
    if (file.type.startsWith('text/') || /\.(txt|md|csv|json|py|js|html|css)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => { if (attachedFile?.name === file.name) attachedFile.text = String(reader.result).slice(0, 12000); };
      reader.readAsText(file);
    }
  }
  elements.attachment.addEventListener('change', () => { if (elements.attachment.files[0]) showAttachment(elements.attachment.files[0]); });

  const modal = $('settingsModal');
  function openSettings() { modal.classList.remove('hidden'); $('apiKeyInput').value = localStorage.getItem('novamind-api-key') || ''; }
  function closeSettings() { modal.classList.add('hidden'); }
  $('openSettingsBtn').addEventListener('click', openSettings);
  $('quickSettingsBtn').addEventListener('click', openSettings);
  $('closeSettingsBtn').addEventListener('click', closeSettings);
  modal.addEventListener('click', (event) => { if (event.target === modal) closeSettings(); });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSettings(); });
  $('toggleKeyVisBtn').addEventListener('click', (event) => {
    const input = $('apiKeyInput');
    input.type = input.type === 'password' ? 'text' : 'password';
    event.currentTarget.textContent = input.type === 'password' ? 'Show' : 'Hide';
  });
  $('saveSettingsBtn').addEventListener('click', () => {
    settings.model = $('modelSelect').value;
    settings.temperature = $('tempSlider').value;
    settings.persona = elements.persona.value;
    settings.customPrompt = $('customSystemPrompt').value;
    const key = $('apiKeyInput').value.trim();
    if (key) localStorage.setItem('novamind-api-key', key); else localStorage.removeItem('novamind-api-key');
    saveSettings();
    elements.modelBadge.textContent = settings.model;
    $('tempValue').textContent = settings.temperature;
    $('apiTestStatus').textContent = 'Settings saved in this browser. Live Gemini responses are not connected in this demo.';
    closeSettings();
  });
  $('resetKeyBtn').addEventListener('click', () => { $('apiKeyInput').value = ''; localStorage.removeItem('novamind-api-key'); $('apiTestStatus').textContent = 'Saved API key cleared.'; });
  $('testKeyBtn').addEventListener('click', () => { $('apiTestStatus').textContent = 'Live API testing is not enabled in this school-project demo.'; });
  $('tempSlider').addEventListener('input', () => { $('tempValue').textContent = $('tempSlider').value; });
  $('modelSelect').addEventListener('change', () => { elements.modelBadge.textContent = $('modelSelect').value; });
  elements.persona.addEventListener('change', () => { settings.persona = elements.persona.value; saveSettings(); });

  $('themeToggleBtn').addEventListener('click', () => {
    settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = settings.theme;
    $('themeToggleBtn').textContent = settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode';
    saveSettings();
  });
  $('exportChatBtn').addEventListener('click', () => {
    const chat = activeChat();
    if (!chat?.messages.length) { window.alert('There are no messages in this chat to export yet.'); return; }
    const markdown = `# ${chat.title}\n\n${chat.messages.map((m) => `**${m.role === 'user' ? 'You' : 'NovaMind'}**\n\n${m.text}`).join('\n\n---\n\n')}`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' }));
    link.download = `${chat.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'chat'}.md`;
    link.click(); URL.revokeObjectURL(link.href);
  });

  const sidebar = $('sidebar');
  function closeSidebar() { sidebar.classList.remove('sidebar-open'); $('sidebarBackdrop').classList.remove('visible'); }
  $('menuToggleBtn').addEventListener('click', () => { sidebar.classList.toggle('sidebar-open'); $('sidebarBackdrop').classList.toggle('visible'); });
  $('sidebarBackdrop').addEventListener('click', closeSidebar);

  document.documentElement.dataset.theme = settings.theme || 'dark';
  $('themeToggleBtn').textContent = settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  elements.persona.value = settings.persona || 'general';
  $('modelSelect').value = settings.model || 'gemini-2.5-flash';
  $('tempSlider').value = settings.temperature || '0.7';
  $('tempValue').textContent = $('tempSlider').value;
  $('customSystemPrompt').value = settings.customPrompt || '';
  elements.modelBadge.textContent = $('modelSelect').value;
  render();
})();

let originalItems = [];
let shuffledItems = [];
let currentIndex = -1;
let isTextVisible = false;
let activeDatasetKey = '';
let activeDatasetLabel = '';

const STORAGE_API_KEY = 'english_voice_gemini_api_key';
const STORAGE_SPEED_KEY = 'english_voice_speech_rate';
const STORAGE_VOICE_KEY = 'english_voice_selected_name';
const STORAGE_SAVED_JSONS_KEY = 'english_voice_saved_datasets_v1';
const STORAGE_PROGRESS_KEY = 'english_voice_progress_v1';
const STORAGE_WRITING_KEY = 'english_voice_writing_entries_v1';
const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_WRITING_WORDS = 500;

// ==========================================
// 1. NAVEGACIÓN DE PESTAÑAS
// ==========================================
const tabBtnPractice = document.getElementById('tab-btn-practice');
const tabBtnWriting = document.getElementById('tab-btn-writing');
const tabBtnCreator = document.getElementById('tab-btn-creator');
const tabBtnStats = document.getElementById('tab-btn-stats');

const tabPractice = document.getElementById('tab-practice');
const tabWriting = document.getElementById('tab-writing');
const tabCreator = document.getElementById('tab-creator');
const tabStats = document.getElementById('tab-stats');

function switchTab(target) {
  const isPractice = target === 'practice';
  const isWriting = target === 'writing';
  const isCreator = target === 'creator';
  const isStats = target === 'stats';

  tabBtnPractice.classList.toggle('active', isPractice);
  tabBtnPractice.setAttribute('aria-selected', String(isPractice));
  tabPractice.classList.toggle('hidden', !isPractice);

  tabBtnWriting.classList.toggle('active', isWriting);
  tabBtnWriting.setAttribute('aria-selected', String(isWriting));
  tabWriting.classList.toggle('hidden', !isWriting);

  tabBtnCreator.classList.toggle('active', isCreator);
  tabBtnCreator.setAttribute('aria-selected', String(isCreator));
  tabCreator.classList.toggle('hidden', !isCreator);

  tabBtnStats.classList.toggle('active', isStats);
  tabBtnStats.setAttribute('aria-selected', String(isStats));
  tabStats.classList.toggle('hidden', !isStats);

  if (isWriting) {
    renderSavedWritingList();
  } else if (isCreator) {
    renderSavedDatasetsList();
  } else if (isStats) {
    renderStatsList();
  } else {
    populateSavedJsonDropdown();
    updateCompletedSummaryUI();
  }
}

tabBtnPractice.addEventListener('click', () => switchTab('practice'));
tabBtnWriting.addEventListener('click', () => switchTab('writing'));
tabBtnCreator.addEventListener('click', () => switchTab('creator'));
tabBtnStats.addEventListener('click', () => switchTab('stats'));

// ==========================================
// 2. GESTIÓN DE GEMINI API KEY
// ==========================================
const apiKeyInput = document.getElementById('gemini-api-key-input');
const saveApiKeyBtn = document.getElementById('save-api-key-btn');
const clearApiKeyBtn = document.getElementById('clear-api-key-btn');
const apiKeyStatus = document.getElementById('api-key-status');

function refreshApiKeyStatus() {
  const saved = localStorage.getItem(STORAGE_API_KEY);
  if (saved) {
    apiKeyInput.value = saved;
    apiKeyStatus.textContent = '✅ API key saved in this browser';
  } else {
    apiKeyInput.value = '';
    apiKeyStatus.textContent = '⚠️ No API key saved (required for AI features)';
  }
}

saveApiKeyBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    apiKeyStatus.textContent = '❌ Enter a valid API key first';
    return;
  }
  localStorage.setItem(STORAGE_API_KEY, key);
  apiKeyStatus.textContent = '✅ API key saved in this browser';
});

clearApiKeyBtn.addEventListener('click', () => {
  localStorage.removeItem(STORAGE_API_KEY);
  refreshApiKeyStatus();
});

refreshApiKeyStatus();

// ==========================================
// 3. VOCES TTS (ESCRITORIO Y MÓVIL)
// ==========================================
const speedSelect = document.getElementById('speed-select');
const voiceSelect = document.getElementById('voice-select');
const voiceCountEl = document.getElementById('voice-count');
const synth = window.speechSynthesis;
let availableVoices = [];

function initSpeedPreference() {
  const savedSpeed = localStorage.getItem(STORAGE_SPEED_KEY);
  if (savedSpeed && ['0.75', '0.95', '1.2'].includes(savedSpeed)) {
    speedSelect.value = savedSpeed;
  }
}

speedSelect.addEventListener('change', () => {
  localStorage.setItem(STORAGE_SPEED_KEY, speedSelect.value);
});

function classifyEnglishVoice(voice) {
  const name = (voice.name || '').toLowerCase();
  const lang = (voice.lang || '').toLowerCase();

  const isGoogle = name.includes('google');
  const isUS = lang.startsWith('en-us') || name.includes('united states') || name.includes('us english');
  const isUK = lang.startsWith('en-gb') || name.includes('united kingdom') || name.includes('uk english');

  const femaleHints = ['female', 'samantha', 'victoria', 'karen', 'moira', 'tessa', 'nicky', 'ava', 'allison', 'susan', 'zira', 'jenny', 'aria', 'sfg', 'tpf', 'iol'];
  const maleHints = ['male', 'daniel', 'alex', 'aaron', 'fred', 'oliver', 'arthur', 'gordon', 'david', 'mark', 'guy', 'ryan', 'iob', 'iom', 'tpd'];

  let genderTag = '';
  if (femaleHints.some((h) => name.includes(h))) genderTag = '♀';
  else if (maleHints.some((h) => name.includes(h))) genderTag = '♂';

  let priority = 50;
  if (isGoogle && isUS) priority = 1;
  else if (isGoogle && isUK && name.includes('female')) priority = 2;
  else if (isGoogle && isUK && name.includes('male')) priority = 3;
  else if (isGoogle && isUK) priority = 4;
  else if (isUS && genderTag === '♂') priority = 5;
  else if (isUS && genderTag === '♀') priority = 6;
  else if (isUS) priority = 7;
  else if (isUK && genderTag === '♀') priority = 8;
  else if (isUK && genderTag === '♂') priority = 9;
  else if (isUK) priority = 10;

  return { voice, priority, genderTag };
}

function populateVoiceOptions() {
  if (!synth) return;
  const allVoices = synth.getVoices() || [];
  const englishVoices = allVoices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));

  const classified = englishVoices
    .map(classifyEnglishVoice)
    .sort((a, b) => a.priority - b.priority || a.voice.name.localeCompare(b.voice.name));

  availableVoices = classified.map((c) => c.voice);
  if (voiceCountEl) {
    voiceCountEl.textContent = String(availableVoices.length);
  }

  const savedVoiceName = localStorage.getItem(STORAGE_VOICE_KEY);
  voiceSelect.innerHTML = '';

  if (availableVoices.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Default English (en-US)';
    voiceSelect.appendChild(opt);
    return;
  }

  classified.forEach(({ voice, genderTag }) => {
    const option = document.createElement('option');
    option.value = voice.name;
    const tagPrefix = genderTag ? `${genderTag} ` : '';
    option.textContent = `${tagPrefix}${voice.name} (${voice.lang})`;
    voiceSelect.appendChild(option);
  });

  if (savedVoiceName && availableVoices.some((v) => v.name === savedVoiceName)) {
    voiceSelect.value = savedVoiceName;
  } else {
    voiceSelect.value = availableVoices[0].name;
    localStorage.setItem(STORAGE_VOICE_KEY, availableVoices[0].name);
  }
}

voiceSelect.addEventListener('change', () => {
  localStorage.setItem(STORAGE_VOICE_KEY, voiceSelect.value);
});

initSpeedPreference();
populateVoiceOptions();
if (synth && typeof synth.addEventListener === 'function') {
  synth.addEventListener('voiceschanged', populateVoiceOptions);
}
setTimeout(populateVoiceOptions, 500);
setTimeout(populateVoiceOptions, 1500);

// ==========================================
// 4. ALMACENAMIENTO LOCAL DE DATASETS Y PROGRESO
// ==========================================
function getSavedDatasets() {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_JSONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setSavedDatasets(list) {
  localStorage.setItem(STORAGE_SAVED_JSONS_KEY, JSON.stringify(list));
  populateSavedJsonDropdown();
}

function getTypeLabel(type) {
  const labels = {
    qa_closed: 'Q&A + Answers',
    phrases: 'Phrases',
    qa_open: 'Open Questions',
    image_vocab: 'Image Vocab'
  };
  return labels[type] || 'Custom JSON';
}

function getAllProgressStore() {
  try {
    const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function setAllProgressStore(store) {
  localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(store));
}

function buildItemKey(item, index) {
  const base = item.spokenPrompt || item.displayPrompt || `item_${index}`;
  return `${item.type}::${base.trim().toLowerCase()}`;
}

function ensureDatasetProgressEntry(datasetKey, datasetName, totalItems) {
  if (!datasetKey) return null;
  const store = getAllProgressStore();
  if (!store[datasetKey]) {
    store[datasetKey] = {
      key: datasetKey,
      name: datasetName || datasetKey,
      total: Number.isFinite(totalItems) ? totalItems : 0,
      updatedAt: new Date().toISOString(),
      items: {}
    };
  } else {
    if (datasetName) store[datasetKey].name = datasetName;
    if (Number.isFinite(totalItems) && totalItems > 0) {
      store[datasetKey].total = totalItems;
    }
  }
  setAllProgressStore(store);
  return store[datasetKey];
}

function recordItemEvaluation(datasetKey, datasetName, totalItems, item, itemKey, stars) {
  if (!datasetKey || !itemKey) return;
  const store = getAllProgressStore();
  const entry = store[datasetKey] || {
    key: datasetKey,
    name: datasetName || datasetKey,
    total: totalItems || 0,
    updatedAt: new Date().toISOString(),
    items: {}
  };

  entry.name = datasetName || entry.name || datasetKey;
  if (Number.isFinite(totalItems) && totalItems > 0) {
    entry.total = totalItems;
  }

  const prev = entry.items[itemKey] || { attempts: 0 };
  const status = stars >= 4 ? 'correct' : 'incorrect';

  entry.items[itemKey] = {
    completed: true,
    status,
    lastStars: stars,
    attempts: (prev.attempts || 0) + 1,
    label: item.spokenPrompt || item.displayPrompt || '',
    updatedAt: new Date().toISOString()
  };
  entry.updatedAt = new Date().toISOString();

  store[datasetKey] = entry;
  setAllProgressStore(store);
  updateCompletedSummaryUI();
}

function computeDatasetStats(entry, fallbackTotal = 0) {
  const itemsMap = entry && entry.items && typeof entry.items === 'object' ? entry.items : {};
  const records = Object.values(itemsMap);

  const completed = records.filter((r) => r && r.completed).length;
  const correct = records.filter((r) => r && r.completed && r.status === 'correct').length;
  const incorrect = records.filter((r) => r && r.completed && r.status === 'incorrect').length;
  const total = Math.max(
    Number(entry?.total) || 0,
    Number(fallbackTotal) || 0,
    completed
  );

  return {
    completed,
    correct,
    incorrect,
    total
  };
}

function resetDatasetProgress(datasetKey) {
  if (!datasetKey) return;
  const store = getAllProgressStore();
  if (store[datasetKey]) {
    delete store[datasetKey];
    setAllProgressStore(store);
  }
  if (datasetKey === activeDatasetKey && originalItems.length > 0) {
    ensureDatasetProgressEntry(activeDatasetKey, activeDatasetLabel, originalItems.length);
  }
  updateCompletedSummaryUI();
  renderStatsList();
}

// ==========================================
// 5. MODAL DE ADVERTENCIA ESTILIZADO
// ==========================================
const warningModal = document.getElementById('warning-modal');
const warningModalTitle = document.getElementById('warning-modal-title');
const warningModalDesc = document.getElementById('warning-modal-desc');
const cancelWarningBtn = document.getElementById('cancel-warning-btn');
const confirmWarningBtn = document.getElementById('confirm-warning-btn');
const resetProgressBtn = document.getElementById('reset-progress-btn');

let pendingWarningAction = null;

function openWarningModal({ title, message, confirmText = 'Yes, Reset', onConfirm }) {
  warningModalTitle.textContent = title;
  warningModalDesc.textContent = message;
  confirmWarningBtn.textContent = confirmText;
  pendingWarningAction = typeof onConfirm === 'function' ? onConfirm : null;
  warningModal.classList.remove('hidden');
}

function closeWarningModal() {
  warningModal.classList.add('hidden');
  pendingWarningAction = null;
}

cancelWarningBtn.addEventListener('click', closeWarningModal);

confirmWarningBtn.addEventListener('click', () => {
  const action = pendingWarningAction;
  closeWarningModal();
  if (action) action();
});

warningModal.addEventListener('click', (e) => {
  if (e.target === warningModal) {
    closeWarningModal();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!warningModal.classList.contains('hidden')) {
      closeWarningModal();
    }
    if (writingDetailModal && !writingDetailModal.classList.contains('hidden')) {
      closeWritingDetailModal();
    }
  }
});

resetProgressBtn.addEventListener('click', () => {
  if (!activeDatasetKey || originalItems.length === 0) return;

  openWarningModal({
    title: 'Reset JSON Progress?',
    message: `You are about to erase all saved progress (completed, correct, and incorrect items) for "${activeDatasetLabel}". This cannot be undone.`,
    confirmText: 'Reset Progress',
    onConfirm: () => {
      resetDatasetProgress(activeDatasetKey);
      statusEl.textContent = '🔄 Progress reset for this JSON.';
    }
  });
});

// ==========================================
// 6. PESTAÑA PRÁCTICA (FUENTES Y SESIÓN)
// ==========================================
const sourceRadios = document.querySelectorAll('input[name="json-source"]');
const serverPanel = document.getElementById('server-panel');
const savedPanel = document.getElementById('saved-panel');
const uploadPanel = document.getElementById('upload-panel');
const serverJsonSelect = document.getElementById('server-json-select');
const savedJsonSelect = document.getElementById('saved-json-select');
const fileInput = document.getElementById('json-file');
const fileStatus = document.getElementById('file-status');

const progressEl = document.getElementById('progress');
const completedSummaryEl = document.getElementById('completed-summary');
const toggleVisibilityBtn = document.getElementById('toggle-visibility-btn');
const questionImage = document.getElementById('question-image');
const questionText = document.getElementById('question-text');
const repeatBtn = document.getElementById('repeat-btn');
const micBtn = document.getElementById('mic-btn');
const nextBtn = document.getElementById('next-btn');
const statusEl = document.getElementById('status');
const userAnswerEl = document.getElementById('user-answer');
const starRatingEl = document.getElementById('star-rating');
const feedbackEl = document.getElementById('feedback');

function updateCompletedSummaryUI() {
  if (!activeDatasetKey || originalItems.length === 0) {
    completedSummaryEl.textContent = '';
    resetProgressBtn.disabled = true;
    return;
  }

  const store = getAllProgressStore();
  const stats = computeDatasetStats(store[activeDatasetKey], originalItems.length);
  completedSummaryEl.textContent = `Completed: ${stats.completed} / ${stats.total}`;
  resetProgressBtn.disabled = false;
}

function populateSavedJsonDropdown() {
  const saved = getSavedDatasets();
  const previousValue = savedJsonSelect.value;
  savedJsonSelect.innerHTML = '<option value="">-- Select a saved JSON --</option>';

  saved.forEach((ds) => {
    const opt = document.createElement('option');
    opt.value = ds.id;
    opt.textContent = `${ds.name} (${ds.items.length} items)`;
    savedJsonSelect.appendChild(opt);
  });

  if (previousValue && saved.some((d) => d.id === previousValue)) {
    savedJsonSelect.value = previousValue;
  }
}

populateSavedJsonDropdown();

function shuffleArray(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

sourceRadios.forEach((radio) => {
  radio.addEventListener('change', (e) => {
    const mode = e.target.value;
    resetSessionState();

    serverPanel.classList.toggle('hidden', mode !== 'server');
    savedPanel.classList.toggle('hidden', mode !== 'saved');
    uploadPanel.classList.toggle('hidden', mode !== 'upload');

    if (mode === 'server') {
      fileStatus.textContent = 'Select a server JSON from the dropdown';
      if (serverJsonSelect.value) loadServerJson(serverJsonSelect.value);
    } else if (mode === 'saved') {
      populateSavedJsonDropdown();
      fileStatus.textContent = 'Select a saved dataset from localStorage';
      if (savedJsonSelect.value) loadSavedDatasetById(savedJsonSelect.value);
    } else {
      fileStatus.textContent = 'No file loaded';
    }
  });
});

function resetSessionState() {
  originalItems = [];
  shuffledItems = [];
  currentIndex = -1;
  isTextVisible = false;
  activeDatasetKey = '';
  activeDatasetLabel = '';

  progressEl.textContent = '';
  completedSummaryEl.textContent = '';
  questionImage.src = '';
  questionImage.classList.add('hidden');
  questionText.textContent = 'Select or load a JSON to start practicing';
  questionText.classList.remove('concealed', 'hidden');
  userAnswerEl.textContent = '';
  starRatingEl.textContent = '';
  feedbackEl.textContent = '';
  feedbackEl.className = 'feedback';
  statusEl.textContent = '';

  toggleVisibilityBtn.disabled = true;
  toggleVisibilityBtn.textContent = '👁️ Show';
  resetProgressBtn.disabled = true;
  repeatBtn.disabled = true;
  micBtn.disabled = true;
  nextBtn.disabled = true;
}

function normalizeBase64ImageSrc(rawImage) {
  const trimmed = rawImage.trim();
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  return `data:image/png;base64,${trimmed}`;
}

function parseAndNormalizeDataset(rawData) {
  if (!Array.isArray(rawData) || rawData.length === 0) {
    throw new Error('JSON must be a non-empty array.');
  }

  return rawData.map((item, idx) => {
    let normalizedItem;

    if (typeof item.image === 'string' && item.image.trim() !== '') {
      const answers = Array.isArray(item.answers)
        ? item.answers.filter((a) => typeof a === 'string' && a.trim() !== '')
        : typeof item.answer === 'string' && item.answer.trim() !== ''
          ? [item.answer.trim()]
          : [];

      if (answers.length === 0) {
        throw new Error('Image item must contain "answer" (or "answers").');
      }

      normalizedItem = {
        type: 'image',
        imageSrc: normalizeBase64ImageSrc(item.image),
        displayPrompt: `Answer: "${answers[0]}"`,
        spokenPrompt: '',
        expectedTargets: answers
      };
    } else if (typeof item.phrase === 'string' && item.phrase.trim() !== '') {
      const phrase = item.phrase.trim();
      normalizedItem = {
        type: 'phrase',
        displayPrompt: `Say the phrase: "${phrase}"`,
        spokenPrompt: phrase,
        expectedTargets: [phrase]
      };
    } else if (typeof item.question === 'string' && item.question.trim() !== '') {
      const answers = Array.isArray(item.answers)
        ? item.answers.filter((a) => typeof a === 'string' && a.trim() !== '')
        : typeof item.answer === 'string' && item.answer.trim() !== ''
          ? [item.answer.trim()]
          : [];

      const question = item.question.trim();
      normalizedItem = {
        type: answers.length > 0 ? 'qa_closed' : 'qa_open',
        displayPrompt: question,
        spokenPrompt: question,
        expectedTargets: answers
      };
    } else {
      throw new Error('Each item must contain "image"+"answer", "phrase", or "question".');
    }

    normalizedItem.progressKey = buildItemKey(normalizedItem, idx);
    return normalizedItem;
  });
}

function initializeDataset(parsedData, sourceLabel, datasetKey = '') {
  const normalized = parseAndNormalizeDataset(parsedData);
  originalItems = normalized;
  shuffledItems = shuffleArray(originalItems);
  currentIndex = -1;
  isTextVisible = false;

  activeDatasetLabel = sourceLabel || 'Custom JSON';
  activeDatasetKey = datasetKey || `custom::${activeDatasetLabel}::${originalItems.length}`;
  ensureDatasetProgressEntry(activeDatasetKey, activeDatasetLabel, originalItems.length);

  fileStatus.textContent = `✅ ${activeDatasetLabel} (${originalItems.length} items)`;
  progressEl.textContent = '';
  updateCompletedSummaryUI();

  questionImage.src = '';
  questionImage.classList.add('hidden');
  questionText.textContent = 'Ready. Tap "Next Item" to begin.';
  questionText.classList.remove('concealed', 'hidden');
  userAnswerEl.textContent = '';
  starRatingEl.textContent = '';
  feedbackEl.textContent = '';
  feedbackEl.className = 'feedback';
  statusEl.textContent = '';

  toggleVisibilityBtn.disabled = true;
  toggleVisibilityBtn.textContent = '👁️ Show';
  resetProgressBtn.disabled = false;
  nextBtn.disabled = false;
  repeatBtn.disabled = true;
  micBtn.disabled = true;
}

function handleLoadError(sourceLabel) {
  fileStatus.textContent = `❌ Error loading ${sourceLabel}`;
  questionImage.src = '';
  questionImage.classList.add('hidden');
  questionText.textContent = 'Check that the JSON exists and follows a valid format.';
  questionText.classList.remove('concealed', 'hidden');
  nextBtn.disabled = true;
  repeatBtn.disabled = true;
  micBtn.disabled = true;
  toggleVisibilityBtn.disabled = true;
  resetProgressBtn.disabled = true;
}

async function loadServerJson(url) {
  if (!url) return;
  fileStatus.textContent = `⏳ Loading ${url}...`;
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const json = await response.json();
    const label = url.split('/').pop() || url;
    initializeDataset(json, label, `server::${url}`);
  } catch {
    handleLoadError(url);
  }
}

function loadSavedDatasetById(id) {
  const dataset = getSavedDatasets().find((d) => d.id === id);
  if (!dataset) {
    resetSessionState();
    return;
  }
  try {
    initializeDataset(dataset.items, dataset.name, `saved::${dataset.id}`);
  } catch {
    handleLoadError(dataset.name);
  }
}

serverJsonSelect.addEventListener('change', (e) => {
  if (e.target.value) loadServerJson(e.target.value);
  else resetSessionState();
});

savedJsonSelect.addEventListener('change', (e) => {
  if (e.target.value) loadSavedDatasetById(e.target.value);
  else resetSessionState();
});

fileInput.addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsedData = JSON.parse(e.target.result);
      initializeDataset(parsedData, file.name, `file::${file.name}`);
    } catch {
      handleLoadError(file.name);
    }
  };
  reader.readAsText(file);
});

// ==========================================
// 7. TTS Y RECONOCIMIENTO DE VOZ (STT)
// ==========================================
function speak(text) {
  if (!synth || !text) return;
  synth.cancel();
  setTimeout(() => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';

    const rateValue = parseFloat(speedSelect.value);
    utterance.rate = Number.isFinite(rateValue) ? rateValue : 0.95;

    const selectedVoiceName = voiceSelect.value;
    if (selectedVoiceName) {
      const chosenVoice = availableVoices.find((v) => v.name === selectedVoiceName);
      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang || 'en-US';
      }
    }

    synth.speak(utterance);
  }, 150);
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;
if (recognition) {
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;
}

function normalizeEnglish(text) {
  let clean = text.toLowerCase().replace(/[’‘]/g, "'").trim();

  const contractions = {
    "i'm": "i am", "you're": "you are", "he's": "he is", "she's": "she is",
    "it's": "it is", "we're": "we are", "they're": "they are", "don't": "do not",
    "doesn't": "does not", "didn't": "did not", "can't": "cannot", "cannot": "can not",
    "won't": "will not", "wouldn't": "would not", "couldn't": "could not",
    "shouldn't": "should not", "isn't": "is not", "aren't": "are not",
    "wasn't": "was not", "weren't": "were not", "haven't": "have not",
    "hasn't": "has not", "hadn't": "had not", "i've": "i have", "you've": "you have",
    "we've": "we have", "they've": "they have", "i'll": "i will", "you'll": "you will",
    "he'll": "he will", "she'll": "she will", "we'll": "we will", "they'll": "they will",
    "what's": "what is", "where's": "where is", "who's": "who is", "that's": "that is",
    "there's": "there is", "let's": "let us"
  };

  for (const [shortForm, fullForm] of Object.entries(contractions)) {
    const regex = new RegExp(`\b${shortForm}\b`, 'g');
    clean = clean.replace(regex, fullForm);
  }

  return clean
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"'!]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function orderedMatchedWordsCount(expectedWords, spokenWords) {
  const m = expectedWords.length;
  const n = spokenWords.length;
  if (m === 0 || n === 0) return 0;

  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (expectedWords[i - 1] === spokenWords[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  return dp[m][n];
}

function evaluateClosedSpeech(alternatives, validTargets) {
  let bestResult = {
    stars: 0,
    matchedWords: 0,
    totalWords: 1,
    bestTarget: validTargets[0],
    scoreRatio: 0
  };

  for (const spokenAlt of alternatives) {
    const spokenNorm = normalizeEnglish(spokenAlt);
    const spokenWords = spokenNorm ? spokenNorm.split(' ') : [];

    for (const target of validTargets) {
      const targetNorm = normalizeEnglish(target);
      const targetWords = targetNorm ? targetNorm.split(' ') : [];
      const totalWords = Math.max(targetWords.length, 1);

      const matched = orderedMatchedWordsCount(targetWords, spokenWords);
      const extraWordsPenalty = Math.max(0, spokenWords.length - matched) * 0.15;
      const rawRatio = Math.max(0, (matched - extraWordsPenalty) / totalWords);
      const ratio = spokenNorm === targetNorm ? 1 : Math.min(1, rawRatio);

      let stars = 0;
      if (ratio >= 0.99) stars = 5;
      else if (ratio >= 0.75) stars = 4;
      else if (ratio >= 0.5) stars = 3;
      else if (ratio >= 0.25) stars = 2;
      else if (matched >= 1) stars = 1;

      if (stars > bestResult.stars || (stars === bestResult.stars && ratio > bestResult.scoreRatio)) {
        bestResult = { stars, matchedWords: matched, totalWords, bestTarget: target, scoreRatio: ratio };
      }
    }
  }

  return bestResult;
}

async function evaluateOpenQuestionWithGemini(question, spokenAlternatives) {
  const apiKey = localStorage.getItem(STORAGE_API_KEY);
  if (!apiKey) throw new Error('Missing Gemini API key.');

  const prompt = [
    'You are a concise English speaking tutor.',
    `Question: "${question}"`,
    `Spoken transcripts (top alternatives): ${JSON.stringify(spokenAlternatives)}`,
    'Judge if the student answered the question properly and naturally in English.',
    'Rate from 0 to 5 stars considering relevance to the question, word order, and English correctness.',
    'Keep "feedback" VERY SHORT (max 1 short sentence).',
    'If stars < 4, start with "Incorrect. You can say: " followed by a brief natural example answer.',
    'If stars >= 4, give a short positive note (e.g., "Great answer!").',
    'Respond ONLY with valid JSON: {"stars": 0..5, "feedback": "..."}'
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) throw new Error(`HTTP ${response.status}`);

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(rawText);

  const stars = Math.max(0, Math.min(5, Number(parsed.stars) || 0));
  const feedback = typeof parsed.feedback === 'string' && parsed.feedback.trim()
    ? parsed.feedback.trim()
    : stars >= 4
      ? 'Great answer!'
      : 'Incorrect. Try answering the question directly.';

  return { stars, feedback };
}

function renderStars(stars) {
  return `${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} (${stars}/5)`;
}

function renderCurrentPrompt() {
  if (currentIndex < 0 || !shuffledItems[currentIndex]) return;
  const item = shuffledItems[currentIndex];

  if (item.type === 'image') {
    questionImage.src = item.imageSrc;
    questionImage.classList.remove('hidden');

    if (isTextVisible) {
      questionText.textContent = item.displayPrompt;
      questionText.classList.remove('concealed', 'hidden');
      toggleVisibilityBtn.textContent = '🙈 Hide';
    } else {
      questionText.textContent = '🔒 Answer hidden — tap "Show" to reveal';
      questionText.classList.add('concealed');
      questionText.classList.remove('hidden');
      toggleVisibilityBtn.textContent = '👁️ Show';
    }
    return;
  }

  questionImage.src = '';
  questionImage.classList.add('hidden');
  questionText.classList.remove('hidden');

  if (isTextVisible) {
    questionText.textContent = item.displayPrompt;
    questionText.classList.remove('concealed');
    toggleVisibilityBtn.textContent = '🙈 Hide';
  } else {
    questionText.textContent =
      item.type === 'phrase'
        ? '🔒 Phrase hidden — tap "Show" to reveal'
        : '🔒 Question hidden — tap "Show" to reveal';
    questionText.classList.add('concealed');
    toggleVisibilityBtn.textContent = '👁️ Show';
  }
}

toggleVisibilityBtn.addEventListener('click', () => {
  if (currentIndex < 0) return;
  isTextVisible = !isTextVisible;
  renderCurrentPrompt();
});

function loadNextItem() {
  if (shuffledItems.length === 0) return;

  currentIndex++;
  if (currentIndex >= shuffledItems.length) {
    shuffledItems = shuffleArray(originalItems);
    currentIndex = 0;
    statusEl.textContent = '🔄 New random round started';
  } else {
    statusEl.textContent = '';
  }

  const currentItem = shuffledItems[currentIndex];
  isTextVisible = false;

  progressEl.textContent = `Item ${currentIndex + 1} of ${shuffledItems.length}`;
  updateCompletedSummaryUI();
  renderCurrentPrompt();
  userAnswerEl.textContent = '';
  starRatingEl.textContent = '';
  feedbackEl.textContent = '';
  feedbackEl.className = 'feedback';

  toggleVisibilityBtn.disabled = false;
  repeatBtn.disabled = currentItem.type === 'image' && !currentItem.spokenPrompt;
  micBtn.disabled = false;

  if (currentItem.type !== 'image' && currentItem.spokenPrompt) {
    speak(currentItem.spokenPrompt);
  } else if (synth) {
    synth.cancel();
  }
}

nextBtn.addEventListener('click', loadNextItem);

repeatBtn.addEventListener('click', () => {
  if (currentIndex >= 0) {
    const currentItem = shuffledItems[currentIndex];
    const textToSpeak = currentItem.spokenPrompt || currentItem.expectedTargets?.[0] || '';
    speak(textToSpeak);
  }
});

micBtn.addEventListener('click', () => {
  if (!recognition) {
    statusEl.textContent = 'Speech recognition is not supported in this browser.';
    return;
  }
  try {
    synth.cancel();
    recognition.start();
  } catch {
    recognition.stop();
  }
});

if (recognition) {
  recognition.onstart = () => {
    micBtn.classList.add('listening');
    statusEl.textContent = 'Listening... speak in English.';
  };

  recognition.onresult = async (event) => {
    const alternatives = Array.from(event.results[0]).map((alt) => alt.transcript);
    const primarySpoken = alternatives[0];
    const currentItem = shuffledItems[currentIndex];

    userAnswerEl.textContent = `You said: "${primarySpoken}"`;

    if (currentItem.type === 'qa_open') {
      statusEl.textContent = 'Evaluating with Gemini...';
      micBtn.disabled = true;

      try {
        const aiResult = await evaluateOpenQuestionWithGemini(currentItem.spokenPrompt, alternatives);
        recordItemEvaluation(
          activeDatasetKey,
          activeDatasetLabel,
          originalItems.length,
          currentItem,
          currentItem.progressKey,
          aiResult.stars
        );
        starRatingEl.textContent = renderStars(aiResult.stars);
        feedbackEl.textContent = aiResult.feedback;
        feedbackEl.className =
          aiResult.stars >= 4 ? 'feedback correct' : aiResult.stars >= 2 ? 'feedback partial' : 'feedback incorrect';
        speak(aiResult.feedback);
      } catch {
        recordItemEvaluation(
          activeDatasetKey,
          activeDatasetLabel,
          originalItems.length,
          currentItem,
          currentItem.progressKey,
          0
        );
        starRatingEl.textContent = '☆☆☆☆☆ (0/5)';
        feedbackEl.textContent = 'Incorrect. Save a valid Gemini API key to evaluate open questions.';
        feedbackEl.className = 'feedback incorrect';
      } finally {
        statusEl.textContent = '';
        micBtn.disabled = false;
      }
      return;
    }

    const result = evaluateClosedSpeech(alternatives, currentItem.expectedTargets);
    recordItemEvaluation(
      activeDatasetKey,
      activeDatasetLabel,
      originalItems.length,
      currentItem,
      currentItem.progressKey,
      result.stars
    );
    starRatingEl.textContent = renderStars(result.stars);

    if (result.stars >= 4) {
      feedbackEl.textContent = `Great! (${result.matchedWords}/${result.totalWords} ordered words matched)`;
      feedbackEl.className = 'feedback correct';
      speak('Great job!');
    } else if (result.stars >= 2) {
      feedbackEl.textContent = `Incorrect. You can say: ${result.bestTarget}`;
      feedbackEl.className = 'feedback partial';
      speak(`Incorrect. You can say: ${result.bestTarget}`);
    } else {
      feedbackEl.textContent = `Incorrect. You can say: ${result.bestTarget}`;
      feedbackEl.className = 'feedback incorrect';
      speak(`Incorrect. You can say: ${result.bestTarget}`);
    }
  };

  recognition.onspeechend = () => {
    recognition.stop();
    micBtn.classList.remove('listening');
    if (statusEl.textContent === 'Listening... speak in English.') {
      statusEl.textContent = '';
    }
  };

  recognition.onerror = (event) => {
    micBtn.classList.remove('listening');
    statusEl.textContent = `Microphone error: ${event.error}`;
  };
}

// ==========================================
// 8. PESTAÑA WRITING PRACTICE (MAX 500 PALABRAS)
// ==========================================
const writingDifficultySelect = document.getElementById('writing-difficulty-select');
const randomTopicBtn = document.getElementById('random-topic-btn');
const writingTopicInput = document.getElementById('writing-topic-input');
const writingParagraphInput = document.getElementById('writing-paragraph-input');
const writingWordCountEl = document.getElementById('writing-word-count');
const evaluateWritingBtn = document.getElementById('evaluate-writing-btn');
const writingStatusEl = document.getElementById('writing-status');

const writingFeedbackBox = document.getElementById('writing-feedback-box');
const writingFeedbackBadge = document.getElementById('writing-feedback-badge');
const resWritingTema = document.getElementById('res-writing-tema');
const resWritingParrafo = document.getElementById('res-writing-parrafo');
const resWritingFeedback = document.getElementById('res-writing-feedback');

const writingTotalBadge = document.getElementById('writing-total-badge');
const searchWritingInput = document.getElementById('search-writing-input');
const filterWritingDifficulty = document.getElementById('filter-writing-difficulty');
const savedWritingListEl = document.getElementById('saved-writing-list');

const writingDetailModal = document.getElementById('writing-detail-modal');
const writingDetailLevel = document.getElementById('writing-detail-level');
const writingDetailDate = document.getElementById('writing-detail-date');
const writingDetailTitle = document.getElementById('writing-detail-title');
const detailTemaText = document.getElementById('detail-tema-text');
const detailParrafoText = document.getElementById('detail-parrafo-text');
const detailFeedbackText = document.getElementById('detail-feedback-text');
const closeWritingDetailBtn = document.getElementById('close-writing-detail-btn');

const RANDOM_TOPICS_A1_B2 = [
  // A1 - A2 (Easy)
  '[A1] My daily morning routine from waking up to breakfast',
  '[A1] Describing my family members and what they do',
  '[A1] My favorite food and how I prepare it',
  '[A1] What I usually do on weekends at home',
  '[A1] Describing my bedroom and favorite objects',
  '[A2] A memorable trip I took with friends or family',
  '[A2] My plans for next weekend and why I am excited',
  '[A2] Comparing life in a small town versus a big city',
  '[A2] A hobby that helps me relax after work or study',
  '[A2] Describing a movie or TV series I recently watched',
  // B1 (Medium)
  '[B1] How learning English can improve my career opportunities',
  '[B1] Advantages and disadvantages of working from home',
  '[B1] A challenging problem I solved recently and what I learned',
  '[B1] How technology has changed the way people communicate',
  '[B1] Why maintaining a healthy work-life balance is important',
  '[B1] Describe a skill you would like to master in the next two years',
  // B2 (Hard)
  '[B2] The impact of artificial intelligence on modern software engineering',
  '[B2] Should universities focus more on practical skills than theoretical knowledge?',
  '[B2] How social media influences public opinion and daily habits',
  '[B2] Environmental responsibility: individual actions versus government policies',
  '[B2] Cultural differences you might face when traveling or living abroad',
  '[B2] Is lifelong learning essential in today’s fast-changing job market?'
];

function getSavedWritingEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_WRITING_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setSavedWritingEntries(list) {
  localStorage.setItem(STORAGE_WRITING_KEY, JSON.stringify(list));
}

function countWords(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function enforceMaxWords() {
  const raw = writingParagraphInput.value;
  const words = raw.trim() ? raw.trim().split(/\s+/) : [];
  if (words.length > MAX_WRITING_WORDS) {
    const truncated = words.slice(0, MAX_WRITING_WORDS).join(' ');
    writingParagraphInput.value = truncated;
  }
  const currentCount = countWords(writingParagraphInput.value);
  writingWordCountEl.textContent = `${currentCount} / ${MAX_WRITING_WORDS} words`;
  writingWordCountEl.classList.toggle('limit-reached', currentCount >= MAX_WRITING_WORDS);
}

writingParagraphInput.addEventListener('input', enforceMaxWords);

randomTopicBtn.addEventListener('click', () => {
  const diff = writingDifficultySelect.value;
  let pool = RANDOM_TOPICS_A1_B2;
  if (diff === 'easy') {
    pool = RANDOM_TOPICS_A1_B2.filter((t) => t.startsWith('[A1]') || t.startsWith('[A2]'));
  } else if (diff === 'medium') {
    pool = RANDOM_TOPICS_A1_B2.filter((t) => t.startsWith('[B1]') || t.startsWith('[A2]'));
  } else if (diff === 'hard') {
    pool = RANDOM_TOPICS_A1_B2.filter((t) => t.startsWith('[B2]') || t.startsWith('[B1]'));
  }
  const currentTopic = writingTopicInput.value.trim();
  const candidates = pool.filter((t) => t !== currentTopic);
  const chosenPool = candidates.length > 0 ? candidates : pool;
  const randomTopic = chosenPool[Math.floor(Math.random() * chosenPool.length)];
  writingTopicInput.value = randomTopic;
  writingStatusEl.textContent = '🎲 Random topic generated (A1–B2). Write your paragraph below!';
});

async function evaluateWritingWithGemini(difficulty, topic, paragraph) {
  const apiKey = localStorage.getItem(STORAGE_API_KEY);
  if (!apiKey) {
    throw new Error('Save your Gemini API key above first.');
  }

  const difficultyRubric = {
    easy: 'Difficulty: EASY (CEFR A1-A2). Be encouraging, focus on basic sentence structure, verb tenses, and essential vocabulary. Provide simple corrections and a clear corrected version.',
    medium: 'Difficulty: MEDIUM (CEFR B1). Evaluate grammar accuracy, connectors, verb tense consistency, and natural phrasing. Point out errors and show an improved B1 version.',
    hard: 'Difficulty: HARD (CEFR B2). Evaluate strictly for B2 precision, coherence, advanced vocabulary, collocations, and nuance. Highlight subtle grammar/style issues and provide a polished B2 version.'
  };

  const prompt = [
    'You are an expert English writing coach.',
    difficultyRubric[difficulty] || difficultyRubric.medium,
    `Topic (tema): "${topic}"`,
    `Student Paragraph (parrafo): "${paragraph}"`,
    'Analyze the student paragraph carefully and provide constructive, actionable feedback in clear English (including: 1. Overall assessment & score out of 10, 2. Grammar & vocabulary corrections, 3. Improved version).',
    'Respond ONLY with valid JSON using this exact schema: {"feedback": "..."}'
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(rawText);
  const feedbackText = typeof parsed.feedback === 'string' && parsed.feedback.trim()
    ? parsed.feedback.trim()
    : 'Good effort! Review verb tenses and sentence connectors for smoother flow.';

  return feedbackText;
}

evaluateWritingBtn.addEventListener('click', async () => {
  const difficulty = writingDifficultySelect.value;
  const tema = writingTopicInput.value.trim();
  const parrafo = writingParagraphInput.value.trim();
  const wordCount = countWords(parrafo);

  if (!tema) {
    writingStatusEl.textContent = '⚠️ Enter a topic or click Random Topic first.';
    return;
  }
  if (!parrafo) {
    writingStatusEl.textContent = '⚠️ Write a paragraph before requesting feedback.';
    return;
  }
  if (wordCount > MAX_WRITING_WORDS) {
    writingStatusEl.textContent = `⚠️ Maximum allowed is ${MAX_WRITING_WORDS} words (current: ${wordCount}).`;
    return;
  }

  evaluateWritingBtn.disabled = true;
  writingStatusEl.textContent = '⏳ Evaluating your writing with Gemini...';

  try {
    const feedback = await evaluateWritingWithGemini(difficulty, tema, parrafo);

    const newRecord = {
      id: `wr_${Date.now()}`,
      difficulty,
      wordCount,
      createdAt: new Date().toISOString(),
      tema,
      parrafo,
      feedback
    };

    const list = getSavedWritingEntries();
    list.unshift(newRecord);
    setSavedWritingEntries(list);

    writingFeedbackBadge.textContent = difficulty.toUpperCase();
    resWritingTema.textContent = tema;
    resWritingParrafo.textContent = parrafo;
    resWritingFeedback.textContent = feedback;
    writingFeedbackBox.classList.remove('hidden');

    renderSavedWritingList();
    writingStatusEl.textContent = '✅ Feedback received and saved in localStorage!';
  } catch (err) {
    writingStatusEl.textContent = `❌ Evaluation failed: ${err.message}`;
  } finally {
    evaluateWritingBtn.disabled = false;
  }
});

function openWritingDetailModal(entry) {
  if (!entry) return;
  writingDetailLevel.textContent = (entry.difficulty || 'medium').toUpperCase();
  writingDetailDate.textContent = entry.createdAt
    ? `${new Date(entry.createdAt).toLocaleString()} • ${entry.wordCount || countWords(entry.parrafo)} words`
    : '';
  writingDetailTitle.textContent = entry.tema || 'Writing Practice';
  detailTemaText.textContent = entry.tema || '';
  detailParrafoText.textContent = entry.parrafo || '';
  detailFeedbackText.textContent = entry.feedback || '';
  writingDetailModal.classList.remove('hidden');
}

function closeWritingDetailModal() {
  writingDetailModal.classList.add('hidden');
}

closeWritingDetailBtn.addEventListener('click', closeWritingDetailModal);
writingDetailModal.addEventListener('click', (e) => {
  if (e.target === writingDetailModal) {
    closeWritingDetailModal();
  }
});

function renderSavedWritingList() {
  const all = getSavedWritingEntries();
  writingTotalBadge.textContent = String(all.length);

  const query = (searchWritingInput.value || '').toLowerCase().trim();
  const levelFilter = filterWritingDifficulty.value || 'all';

  const filtered = all.filter((entry) => {
    const matchesLevel = levelFilter === 'all' || entry.difficulty === levelFilter;
    if (!matchesLevel) return false;
    if (!query) return true;
    return (
      (entry.tema || '').toLowerCase().includes(query) ||
      (entry.parrafo || '').toLowerCase().includes(query) ||
      (entry.feedback || '').toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    savedWritingListEl.innerHTML = `<p class="empty-msg">${
      all.length === 0 ? 'No writing entries saved yet.' : 'No writing entries match your filter.'
    }</p>`;
    return;
  }

  savedWritingListEl.innerHTML = '';

  filtered.forEach((entry) => {
    const card = document.createElement('div');
    card.className = 'saved-item-card';
    const dateStr = entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '';
    const diff = entry.difficulty || 'medium';
    const wCount = entry.wordCount || countWords(entry.parrafo);

    card.innerHTML = `
      <div class="saved-item-top">
        <div>
          <div class="saved-item-title">${escapeHtml(entry.tema)}</div>
          <div class="saved-item-meta">
            <span class="difficulty-badge ${escapeHtml(diff)}">${escapeHtml(diff)}</span>
            • ${wCount} words • ${dateStr}
          </div>
        </div>
      </div>
      <div class="writing-card-snippet">${escapeHtml(entry.parrafo)}</div>
      <div class="writing-card-actions">
        <button type="button" class="small-btn" data-writing-action="view" data-id="${escapeHtml(entry.id)}">👁️ Consultar</button>
        <button type="button" class="small-btn danger-btn" data-writing-action="delete" data-id="${escapeHtml(entry.id)}">🗑️ Eliminar</button>
      </div>
    `;

    savedWritingListEl.appendChild(card);
  });
}

searchWritingInput.addEventListener('input', renderSavedWritingList);
filterWritingDifficulty.addEventListener('change', renderSavedWritingList);

savedWritingListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-writing-action]');
  if (!btn) return;

  const action = btn.dataset.writingAction;
  const id = btn.dataset.id;
  const list = getSavedWritingEntries();
  const target = list.find((item) => item.id === id);
  if (!target) return;

  if (action === 'view') {
    openWritingDetailModal(target);
  } else if (action === 'delete') {
    openWarningModal({
      title: 'Eliminar práctica de escritura?',
      message: `Estás a punto de eliminar el párrafo sobre "${target.tema}" y su feedback de Gemini. Esta acción no se puede deshacer.`,
      confirmText: 'Sí, Eliminar',
      onConfirm: () => {
        const updated = getSavedWritingEntries().filter((item) => item.id !== id);
        setSavedWritingEntries(updated);
        renderSavedWritingList();
        writingStatusEl.textContent = '🗑️ Registro de escritura eliminado.';
      }
    });
  }
});

renderSavedWritingList();

// ==========================================
// 9. PESTAÑA 3: CREADOR DE JSON CON GEMINI
// ==========================================
const jsonTypeSelect = document.getElementById('json-type-select');
const jsonNameInput = document.getElementById('json-name-input');
const jsonVocabInput = document.getElementById('json-vocab-input');
const generateJsonBtn = document.getElementById('generate-json-btn');
const creatorStatus = document.getElementById('creator-status');

const previewBox = document.getElementById('preview-box');
const previewCount = document.getElementById('preview-count');
const jsonPreviewTextarea = document.getElementById('json-preview-textarea');
const saveLocalJsonBtn = document.getElementById('save-local-json-btn');
const exportCurrentJsonBtn = document.getElementById('export-current-json-btn');

const searchSavedInput = document.getElementById('search-saved-input');
const savedJsonListEl = document.getElementById('saved-json-list');
const savedTotalBadge = document.getElementById('saved-total-badge');

function buildSchemaInstructions(jsonType) {
  switch (jsonType) {
    case 'qa_closed':
      return [
        'Return a JSON array of objects with exact keys "question" (string) and "answers" (array of 2 to 4 natural valid English answer strings).',
        'Example: [{"question": "Conjugate: Verb: be | Simple Present | 3rd Person Negative (with a complement)", "answers": ["he is not ready", "he isn't ready", "she is not here"]}]'
      ].join('\n');

    case 'phrases':
      return [
        'Return a JSON array of objects with exact key "phrase" (string, natural English sentence or expression to practice speaking).',
        'Example: [{"phrase": "Ordering coffee and breakfast"}, {"phrase": "Could I have the bill, please?"}]'
      ].join('\n');

    case 'qa_open':
      return [
        'Return a JSON array of objects with exact key "question" (string, open-ended conversational English question).',
        'Example: [{"question": "What do you usually do on weekends?"}]'
      ].join('\n');

    case 'image_vocab':
      return [
        'Return a JSON array of objects with exact keys "svg" (a clean, simple, self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">...</svg> illustration representing the vocabulary word) and "answer" (the exact English word or short noun phrase).',
        'Example: [{"svg": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'><circle cx='60' cy='60' r='40' fill='#ef4444'/></svg>", "answer": "red circle"}]'
      ].join('\n');

    default:
      return 'Return a valid JSON array.';
  }
}

function svgToDataUri(svgString) {
  const cleanSvg = svgString.trim();
  const base64 = btoa(unescape(encodeURIComponent(cleanSvg)));
  return `data:image/svg+xml;base64,${base64}`;
}

async function generateDatasetWithGemini() {
  const apiKey = localStorage.getItem(STORAGE_API_KEY);
  if (!apiKey) {
    creatorStatus.textContent = '⚠️ Save your Gemini API key above first.';
    return;
  }

  const jsonType = jsonTypeSelect.value;
  const datasetName = jsonNameInput.value.trim();
  const vocabPrompt = jsonVocabInput.value.trim();

  if (!datasetName) {
    creatorStatus.textContent = '⚠️ Enter a dataset name.';
    return;
  }
  if (!vocabPrompt) {
    creatorStatus.textContent = '⚠️ Enter the vocabulary or topic to generate.';
    return;
  }

  generateJsonBtn.disabled = true;
  creatorStatus.textContent = '⏳ Generating JSON with Gemini...';

  const prompt = [
    'You are an English teaching assistant creating structured practice datasets (CEFR A1-B2).',
    `Dataset Name: "${datasetName}"`,
    `Requested Vocabulary / Topic / Instructions: "${vocabPrompt}"`,
    'Generate between 10 and 100 high-quality items unless the user explicitly requested a different count.',
    buildSchemaInstructions(jsonType),
    'Respond ONLY with a valid JSON array (no markdown fences, no commentary).'
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    let parsedItems = JSON.parse(rawText);

    if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
      throw new Error('Gemini returned an empty or invalid array.');
    }

    if (jsonType === 'image_vocab') {
      parsedItems = parsedItems.map((entry) => {
        if (entry.svg && !entry.image) {
          return {
            image: svgToDataUri(entry.svg),
            answer: String(entry.answer || '').trim()
          };
        }
        return entry;
      });
    }

    parseAndNormalizeDataset(parsedItems);

    jsonPreviewTextarea.value = JSON.stringify(parsedItems, null, 2);
    previewCount.textContent = `${parsedItems.length} items ready`;
    previewBox.classList.remove('hidden');
    creatorStatus.textContent = '✅ JSON generated! Review, save to localStorage, or export.';
  } catch (err) {
    creatorStatus.textContent = `❌ Generation failed: ${err.message}`;
  } finally {
    generateJsonBtn.disabled = false;
  }
}

generateJsonBtn.addEventListener('click', generateDatasetWithGemini);

function downloadJsonFile(filename, dataObject) {
  const safeName = filename
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'english-practice';

  const blob = new Blob([JSON.stringify(dataObject, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

saveLocalJsonBtn.addEventListener('click', () => {
  const name = jsonNameInput.value.trim();
  if (!name) {
    creatorStatus.textContent = '⚠️ Enter a dataset name before saving.';
    return;
  }

  try {
    const items = JSON.parse(jsonPreviewTextarea.value);
    parseAndNormalizeDataset(items);

    const list = getSavedDatasets();
    const newEntry = {
      id: `ds_${Date.now()}`,
      name,
      type: jsonTypeSelect.value,
      vocabulary: jsonVocabInput.value.trim(),
      createdAt: new Date().toISOString(),
      items
    };

    list.unshift(newEntry);
    setSavedDatasets(list);
    ensureDatasetProgressEntry(`saved::${newEntry.id}`, newEntry.name, items.length);
    renderSavedDatasetsList();
    creatorStatus.textContent = `💾 Saved "${name}" to localStorage!`;
  } catch (err) {
    creatorStatus.textContent = `❌ Invalid JSON in preview: ${err.message}`;
  }
});

exportCurrentJsonBtn.addEventListener('click', () => {
  try {
    const items = JSON.parse(jsonPreviewTextarea.value);
    const name = jsonNameInput.value.trim() || 'english-practice';
    downloadJsonFile(name, items);
  } catch (err) {
    creatorStatus.textContent = `❌ Cannot export invalid JSON: ${err.message}`;
  }
});

// ==========================================
// 10. LISTAR, BUSCAR, EXPORTAR Y CARGAR GUARDADOS
// ==========================================
function renderSavedDatasetsList() {
  const all = getSavedDatasets();
  savedTotalBadge.textContent = String(all.length);

  const query = (searchSavedInput.value || '').toLowerCase().trim();
  const filtered = query
    ? all.filter((ds) => {
        const inName = (ds.name || '').toLowerCase().includes(query);
        const inVocab = (ds.vocabulary || '').toLowerCase().includes(query);
        const inType = getTypeLabel(ds.type).toLowerCase().includes(query);
        const inContent = JSON.stringify(ds.items).toLowerCase().includes(query);
        return inName || inVocab || inType || inContent;
      })
    : all;

  if (filtered.length === 0) {
    savedJsonListEl.innerHTML = `<p class="empty-msg">${
      all.length === 0 ? 'No saved JSON datasets yet.' : 'No datasets match your search.'
    }</p>`;
    return;
  }

  savedJsonListEl.innerHTML = '';

  filtered.forEach((ds) => {
    const card = document.createElement('div');
    card.className = 'saved-item-card';

    const dateStr = ds.createdAt ? new Date(ds.createdAt).toLocaleDateString() : '';

    card.innerHTML = `
      <div class="saved-item-top">
        <div>
          <div class="saved-item-title">${escapeHtml(ds.name)}</div>
          <div class="saved-item-meta">${getTypeLabel(ds.type)} • ${ds.items.length} items • ${dateStr}</div>
        </div>
      </div>
      <div class="saved-item-actions">
        <button type="button" class="small-btn success-btn" data-action="practice" data-id="${ds.id}">▶ Practice</button>
        <button type="button" class="small-btn" data-action="export" data-id="${ds.id}">⬇️ Export</button>
        <button type="button" class="small-btn danger-btn" data-action="delete" data-id="${ds.id}">🗑️</button>
      </div>
    `;

    savedJsonListEl.appendChild(card);
  });
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

searchSavedInput.addEventListener('input', renderSavedDatasetsList);

savedJsonListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const list = getSavedDatasets();
  const target = list.find((d) => d.id === id);
  if (!target) return;

  if (action === 'practice') {
    activateSavedDatasetForPractice(target.id);
  } else if (action === 'export') {
    downloadJsonFile(target.name, target.items);
  } else if (action === 'delete') {
    const updated = list.filter((d) => d.id !== id);
    setSavedDatasets(updated);
    renderSavedDatasetsList();
  }
});

function activateSavedDatasetForPractice(id) {
  switchTab('practice');
  document.getElementById('source-saved').checked = true;
  serverPanel.classList.add('hidden');
  savedPanel.classList.remove('hidden');
  uploadPanel.classList.add('hidden');
  populateSavedJsonDropdown();
  savedJsonSelect.value = id;
  loadSavedDatasetById(id);
}

function activateServerDatasetForPractice(url) {
  switchTab('practice');
  document.getElementById('source-server').checked = true;
  serverPanel.classList.remove('hidden');
  savedPanel.classList.add('hidden');
  uploadPanel.classList.add('hidden');
  serverJsonSelect.value = url;
  loadServerJson(url);
}

renderSavedDatasetsList();

// ==========================================
// 11. PESTAÑA 4: ESTADÍSTICAS POR JSON
// ==========================================
const searchStatsInput = document.getElementById('search-stats-input');
const statsJsonListEl = document.getElementById('stats-json-list');
const statsDatasetsBadge = document.getElementById('stats-datasets-badge');
const statsSummaryStrip = document.getElementById('stats-summary-strip');

function getKnownJsonEntriesForStats() {
  const store = getAllProgressStore();
  const saved = getSavedDatasets();
  const serverOptions = Array.from(serverJsonSelect.options)
    .filter((opt) => opt.value)
    .map((opt) => ({
      key: `server::${opt.value}`,
      name: opt.textContent.trim(),
      sourceType: 'Server',
      serverUrl: opt.value,
      savedId: '',
      total: 0
    }));

  const savedEntries = saved.map((ds) => ({
    key: `saved::${ds.id}`,
    name: ds.name,
    sourceType: 'Saved JSON',
    serverUrl: '',
    savedId: ds.id,
    total: Array.isArray(ds.items) ? ds.items.length : 0
  }));

  const mergedMap = new Map();

  [...serverOptions, ...savedEntries].forEach((item) => {
    mergedMap.set(item.key, { ...item });
  });

  Object.values(store).forEach((prog) => {
    if (!prog || !prog.key) return;
    const existing = mergedMap.get(prog.key);
    if (existing) {
      existing.name = prog.name || existing.name;
      existing.total = Math.max(existing.total || 0, Number(prog.total) || 0);
      existing.progressEntry = prog;
    } else {
      mergedMap.set(prog.key, {
        key: prog.key,
        name: prog.name || prog.key,
        sourceType: prog.key.startsWith('file::') ? 'File JSON' : 'Custom JSON',
        serverUrl: '',
        savedId: '',
        total: Number(prog.total) || 0,
        progressEntry: prog
      });
    }
  });

  return Array.from(mergedMap.values()).map((entry) => {
    const stats = computeDatasetStats(entry.progressEntry, entry.total);
    return {
      ...entry,
      stats,
      updatedAt: entry.progressEntry?.updatedAt || ''
    };
  });
}

function renderStatsList() {
  const allEntries = getKnownJsonEntriesForStats();
  const query = (searchStatsInput.value || '').toLowerCase().trim();

  const filtered = query
    ? allEntries.filter(
        (e) =>
          e.name.toLowerCase().includes(query) ||
          e.key.toLowerCase().includes(query) ||
          e.sourceType.toLowerCase().includes(query)
      )
    : allEntries;

  statsDatasetsBadge.textContent = String(filtered.length);

  const totals = filtered.reduce(
    (acc, item) => {
      acc.correct += item.stats.correct;
      acc.incorrect += item.stats.incorrect;
      acc.completed += item.stats.completed;
      acc.total += item.stats.total;
      return acc;
    },
    { correct: 0, incorrect: 0, completed: 0, total: 0 }
  );

  statsSummaryStrip.innerHTML = `
    <div class="stat-pill stat-correct">
      <span class="stat-pill-num">${totals.correct}</span>
      <span class="stat-pill-label">Correct</span>
    </div>
    <div class="stat-pill stat-incorrect">
      <span class="stat-pill-num">${totals.incorrect}</span>
      <span class="stat-pill-label">Incorrect</span>
    </div>
    <div class="stat-pill stat-completed">
      <span class="stat-pill-num">${totals.completed}</span>
      <span class="stat-pill-label">Completed</span>
    </div>
    <div class="stat-pill stat-total">
      <span class="stat-pill-num">${totals.total}</span>
      <span class="stat-pill-label">Total</span>
    </div>
  `;

  if (filtered.length === 0) {
    statsJsonListEl.innerHTML = `<p class="empty-msg">No JSON matches "${escapeHtml(searchStatsInput.value)}".</p>`;
    return;
  }

  statsJsonListEl.innerHTML = '';

  filtered.forEach((item) => {
    const { correct, incorrect, completed, total } = item.stats;
    const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;

    const card = document.createElement('div');
    card.className = 'stat-card';

    card.innerHTML = `
      <div class="stat-card-top">
        <div>
          <div class="stat-card-title">${escapeHtml(item.name)}</div>
          <div class="stat-card-meta">${escapeHtml(item.sourceType)} • ${pct}% completed</div>
        </div>
      </div>

      <div class="stat-progress-track" aria-hidden="true">
        <div class="stat-progress-fill" style="width: ${pct}%;"></div>
      </div>

      <div class="stat-metrics-grid">
        <div class="stat-metric">
          <span class="stat-metric-val correct">${correct}</span>
          <span class="stat-metric-lbl">Correct</span>
        </div>
        <div class="stat-metric">
          <span class="stat-metric-val incorrect">${incorrect}</span>
          <span class="stat-metric-lbl">Incorrect</span>
        </div>
        <div class="stat-metric">
          <span class="stat-metric-val completed">${completed}</span>
          <span class="stat-metric-lbl">Completed</span>
        </div>
        <div class="stat-metric">
          <span class="stat-metric-val total">${total}</span>
          <span class="stat-metric-lbl">Total</span>
        </div>
      </div>

      <div class="stat-card-actions">
        ${
          item.savedId
            ? `<button type="button" class="small-btn success-btn" data-stat-action="practice-saved" data-id="${escapeHtml(item.savedId)}">▶ Practice</button>`
            : item.serverUrl
              ? `<button type="button" class="small-btn success-btn" data-stat-action="practice-server" data-url="${escapeHtml(item.serverUrl)}">▶ Practice</button>`
              : `<span></span>`
        }
        <button
          type="button"
          class="small-btn danger-btn"
          data-stat-action="reset"
          data-key="${escapeHtml(item.key)}"
          data-name="${escapeHtml(item.name)}"
          ${completed === 0 && correct === 0 && incorrect === 0 ? 'disabled' : ''}
        >
          🔄 Reset
        </button>
      </div>
    `;

    statsJsonListEl.appendChild(card);
  });
}

searchStatsInput.addEventListener('input', renderStatsList);

statsJsonListEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-stat-action]');
  if (!btn) return;

  const action = btn.dataset.statAction;

  if (action === 'practice-saved' && btn.dataset.id) {
    activateSavedDatasetForPractice(btn.dataset.id);
  } else if (action === 'practice-server' && btn.dataset.url) {
    activateServerDatasetForPractice(btn.dataset.url);
  } else if (action === 'reset' && btn.dataset.key) {
    const key = btn.dataset.key;
    const name = btn.dataset.name || key;
    openWarningModal({
      title: 'Reset JSON Progress?',
      message: `Are you sure you want to reset completed, correct, and incorrect stats for "${name}"?`,
      confirmText: 'Reset Stats',
      onConfirm: () => {
        resetDatasetProgress(key);
      }
    });
  }
});

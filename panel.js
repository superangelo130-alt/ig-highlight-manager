const LANG_STORAGE_KEY = 'ig_hm_lang';

const I18N = {
  en: {
    langBtn: 'IT',
    langTitle: 'Switch to Italian',
    load: 'Load',
    apply: n => `Apply (${n})`,
    reorderTitle: 'Highlights order',
    reorderHintIdle: 'Drag to move',
    reorderHintCalls: n => `${n} extra call${n === 1 ? '' : 's'}`,
    reset: 'Reset',
    hide: 'Hide',
    show: 'Show',
    untitled: 'Untitled',
    storiesCount: n => `${n} ${n === 1 ? 'story' : 'stories'}`,
    moved: 'Moved',
    statusIdle: 'Open instagram.com and click "Load".',
    statusLoading: 'Loading highlights...',
    statusLoaded: n => `Loaded ${n} highlight${n === 1 ? '' : 's'}. Reorder at the top or drag stories between collections.`,
    statusSaving: n => `Applying ${n} operation${n === 1 ? '' : 's'} (please wait a few seconds)...`,
    statusSaved: 'Changes applied! Refresh your IG profile to see them.',
    statusError: msg => `Error: ${msg}`,
    statusSaveError: msg => `Error while saving: ${msg}`,
    errNotInstagram: 'You must be on an instagram.com tab.',
    errReloadTab: 'Reload the Instagram tab (F5) after updating the extension.',
    errNoResponse: 'No response from Instagram.'
  },
  it: {
    langBtn: 'EN',
    langTitle: "Passa all'inglese",
    load: 'Carica',
    apply: n => `Applica (${n})`,
    reorderTitle: 'Ordine raccolte',
    reorderHintIdle: 'Trascina per spostare',
    reorderHintCalls: n => `${n} chiamat${n === 1 ? 'a' : 'e'} extra`,
    reset: 'Ripristina',
    hide: 'Nascondi',
    show: 'Mostra',
    untitled: 'Senza titolo',
    storiesCount: n => `${n} ${n === 1 ? 'storia' : 'storie'}`,
    moved: 'Spostata',
    statusIdle: 'Apri instagram.com e clicca su "Carica".',
    statusLoading: 'Caricamento storie in evidenza...',
    statusLoaded: n => `Caricate ${n} raccolte. Riordinale in cima o trascina le storie.`,
    statusSaving: n => `Applicazione di ${n} operazion${n === 1 ? 'e' : 'i'} in corso (attendi qualche secondo)...`,
    statusSaved: 'Modifiche applicate con successo! Ricarica il profilo IG per vederle.',
    statusError: msg => `Errore: ${msg}`,
    statusSaveError: msg => `Errore durante il salvataggio: ${msg}`,
    errNotInstagram: 'Devi essere su una scheda di instagram.com.',
    errReloadTab: "Ricarica la scheda di Instagram (F5) dopo aver aggiornato l'estensione.",
    errNoResponse: 'Nessuna risposta da Instagram.'
  }
};

let currentLang = localStorage.getItem(LANG_STORAGE_KEY) === 'it' ? 'it' : 'en';
let lastStatus = { key: 'statusIdle', arg: null };

let initialHighlights = [];
let currentHighlights = [];
let draggedStory = null; // { story, fromHighlightId }
let draggedHighlightId = null;
let isReorderCollapsed = false;

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const btnLang = document.getElementById('btnLang');
const btnLoad = document.getElementById('btnLoad');
const btnSave = document.getElementById('btnSave');
const reorderSectionEl = document.getElementById('reorderSection');
const reorderTitleEl = document.getElementById('reorderTitle');
const reorderListEl = document.getElementById('reorderList');
const reorderHintEl = document.getElementById('reorderHint');
const btnResetOrder = document.getElementById('btnResetOrder');
const btnToggleReorder = document.getElementById('btnToggleReorder');

function t() {
  return I18N[currentLang];
}

function setStatus(key, arg = null) {
  lastStatus = { key, arg };
  const entry = t()[key];
  statusEl.textContent = typeof entry === 'function' ? entry(arg) : entry;
}

function applyStaticTranslations() {
  const dict = t();
  document.documentElement.lang = currentLang;
  btnLang.textContent = dict.langBtn;
  btnLang.title = dict.langTitle;
  btnLoad.textContent = dict.load;
  reorderTitleEl.textContent = dict.reorderTitle;
  btnResetOrder.textContent = dict.reset;
  btnToggleReorder.textContent = isReorderCollapsed ? dict.show : dict.hide;
  setStatus(lastStatus.key, lastStatus.arg);
}

btnLang.addEventListener('click', () => {
  currentLang = currentLang === 'en' ? 'it' : 'en';
  localStorage.setItem(LANG_STORAGE_KEY, currentLang);
  applyStaticTranslations();
  renderBoard();
});

applyStaticTranslations();

// Send messages to the active Instagram tab
async function sendToInstagramTab(payload) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url?.includes('instagram.com')) {
    throw new Error(t().errNotInstagram);
  }
  try {
    return await chrome.tabs.sendMessage(tab.id, payload);
  } catch (err) {
    if (err.message?.includes('Receiving end does not exist')) {
      throw new Error(t().errReloadTab);
    }
    throw err;
  }
}

btnLoad.addEventListener('click', async () => {
  setStatus('statusLoading');
  btnLoad.disabled = true;
  try {
    const res = await sendToInstagramTab({ action: 'FETCH_HIGHLIGHTS' });
    if (!res?.success) throw new Error(res?.error || t().errNoResponse);
    
    initialHighlights = JSON.parse(JSON.stringify(res.data));
    currentHighlights = JSON.parse(JSON.stringify(res.data));
    renderBoard();
    setStatus('statusLoaded', currentHighlights.length);
  } catch (err) {
    setStatus('statusError', err.message);
  } finally {
    btnLoad.disabled = false;
  }
});

btnToggleReorder.addEventListener('click', () => {
  isReorderCollapsed = !isReorderCollapsed;
  reorderListEl.classList.toggle('collapsed', isReorderCollapsed);
  btnToggleReorder.textContent = isReorderCollapsed ? t().show : t().hide;
});

btnResetOrder.addEventListener('click', () => {
  const byId = new Map(currentHighlights.map(h => [h.id, h]));
  const restored = initialHighlights.map(h => byId.get(h.id)).filter(Boolean);
  if (restored.length === currentHighlights.length) {
    currentHighlights = restored;
    renderBoard();
  }
});

// Calcola le modifiche alle storie e le chiamate minime per riordinare le raccolte
function computeOperations() {
  const storyOps = [];
  currentHighlights.forEach(curr => {
    const orig = initialHighlights.find(h => h.id === curr.id);
    if (!orig) return;

    const origIds = new Set(orig.items.map(i => String(i.id)));
    const currIds = new Set(curr.items.map(i => String(i.id)));

    const added = [...currIds].filter(id => !origIds.has(id));
    const removed = [...origIds].filter(id => !currIds.has(id));

    if (added.length > 0 || removed.length > 0) {
      storyOps.push({
        type: 'stories',
        highlightId: curr.id,
        title: curr.title,
        added,
        removed
      });
    }
  });

  // Esegui prima le raccolte con aggiunte, poi le rimozioni pure (più sicuro se qualcosa fallisce a metà)
  storyOps.sort((a, b) => (b.added.length > 0) - (a.added.length > 0));

  const origOrder = initialHighlights.map(h => h.id);
  const targetOrder = currentHighlights.map(h => h.id);
  const orderChanged = targetOrder.some((id, idx) => id !== origOrder[idx]);

  const reorderOps = [];
  if (orderChanged) {
    // Simula l'ordine risultante su IG dopo storyOps (ogni edit_reel sposta la raccolta in cima)
    let simOrder = [...origOrder];
    for (const op of storyOps) {
      simOrder = [op.highlightId, ...simOrder.filter(id => id !== op.highlightId)];
    }

    // Trova il suffisso più lungo di targetOrder già nell'ordine relativo corretto in simOrder
    const simPos = new Map(simOrder.map((id, i) => [id, i]));
    let suffixStart = targetOrder.length;
    let nextPos = Infinity;
    for (let i = targetOrder.length - 1; i >= 0; i--) {
      const pos = simPos.get(targetOrder[i]);
      if (pos < nextPos) {
        nextPos = pos;
        suffixStart = i;
      } else {
        break;
      }
    }

    const byId = new Map(currentHighlights.map(h => [h.id, h]));
    for (let i = suffixStart - 1; i >= 0; i--) {
      const hl = byId.get(targetOrder[i]);
      if (hl) {
        reorderOps.push({
          type: 'reorder',
          highlightId: hl.id,
          title: hl.title,
          added: [],
          removed: []
        });
      }
    }
  }

  return [...storyOps, ...reorderOps];
}

function renderReorderBar(pendingOps) {
  if (currentHighlights.length === 0) {
    reorderSectionEl.classList.add('hidden');
    return;
  }

  reorderSectionEl.classList.remove('hidden');
  reorderListEl.innerHTML = '';

  const origIndexById = new Map(initialHighlights.map((h, i) => [h.id, i]));
  const reorderCount = pendingOps.filter(op => op.type === 'reorder').length;
  const orderChanged = currentHighlights.some((h, i) => origIndexById.get(h.id) !== i);

  btnResetOrder.hidden = !orderChanged;
  reorderHintEl.textContent = orderChanged
    ? t().reorderHintCalls(reorderCount)
    : t().reorderHintIdle;

  currentHighlights.forEach((hl, idx) => {
    const chip = document.createElement('div');
    chip.className = 'reorder-chip';
    if (origIndexById.get(hl.id) !== idx) {
      chip.classList.add('moved');
    }
    chip.draggable = true;

    const indexSpan = document.createElement('span');
    indexSpan.className = 'reorder-index';
    indexSpan.textContent = String(idx + 1);

    const img = document.createElement('img');
    img.className = 'reorder-cover';
    img.src = hl.cover || '';
    img.alt = '';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'reorder-name';
    nameSpan.textContent = hl.title || t().untitled;
    nameSpan.title = hl.title || t().untitled;

    chip.append(indexSpan, img, nameSpan);

    chip.addEventListener('dragstart', () => {
      draggedHighlightId = hl.id;
      draggedStory = null;
      chip.classList.add('dragging');
    });

    chip.addEventListener('dragend', () => {
      draggedHighlightId = null;
      chip.classList.remove('dragging');
    });

    chip.addEventListener('dragover', e => {
      if (!draggedHighlightId || draggedHighlightId === hl.id) return;
      e.preventDefault();
      chip.classList.add('drag-over');
    });

    chip.addEventListener('dragleave', () => chip.classList.remove('drag-over'));

    chip.addEventListener('drop', e => {
      e.preventDefault();
      chip.classList.remove('drag-over');
      if (!draggedHighlightId || draggedHighlightId === hl.id) return;

      const fromIndex = currentHighlights.findIndex(h => h.id === draggedHighlightId);
      const toIndex = currentHighlights.findIndex(h => h.id === hl.id);
      if (fromIndex === -1 || toIndex === -1) return;

      const [moved] = currentHighlights.splice(fromIndex, 1);
      currentHighlights.splice(toIndex, 0, moved);
      draggedHighlightId = null;
      renderBoard();
    });

    reorderListEl.appendChild(chip);
  });
}

function renderBoard() {
  boardEl.innerHTML = '';
  const pendingOps = computeOperations();
  btnSave.textContent = t().apply(pendingOps.length);
  btnSave.disabled = pendingOps.length === 0;
  renderReorderBar(pendingOps);

  currentHighlights.forEach(hl => {
    const orig = initialHighlights.find(h => h.id === hl.id);
    const origIds = new Set(orig ? orig.items.map(i => String(i.id)) : []);

    const col = document.createElement('div');
    col.className = 'highlight-col';
    col.innerHTML = `
      <div class="col-header">
        <img class="col-cover" alt="">
        <span class="col-title"></span>
        <span class="col-count"></span>
      </div>
      <div class="stories-grid"></div>
    `;
    col.querySelector('.col-cover').src = hl.cover || '';
    col.querySelector('.col-title').textContent = hl.title || t().untitled;
    col.querySelector('.col-count').textContent = t().storiesCount(hl.items.length);

    // Eventi Drop sulla raccolta (solo per storie)
    col.addEventListener('dragover', e => {
      if (!draggedStory) return;
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', e => {
      e.preventDefault();
      col.classList.remove('drag-over');
      if (!draggedStory || draggedStory.fromHighlightId === hl.id) return;

      // Rimuovi dalla raccolta di origine
      const sourceHl = currentHighlights.find(h => h.id === draggedStory.fromHighlightId);
      sourceHl.items = sourceHl.items.filter(i => String(i.id) !== String(draggedStory.story.id));

      // Aggiungi a quella di destinazione (se non già presente)
      if (!hl.items.some(i => String(i.id) === String(draggedStory.story.id))) {
        hl.items.push(draggedStory.story);
      }

      draggedStory = null;
      renderBoard();
    });

    const grid = col.querySelector('.stories-grid');
    hl.items.forEach(story => {
      const card = document.createElement('div');
      card.className = 'story-card';
      card.draggable = true;
      
      const isNew = !origIds.has(String(story.id));
      card.innerHTML = `
        <img src="${story.thumb}" alt="">
        ${isNew ? `<span class="badge-moved">${t().moved}</span>` : ''}
      `;

      card.addEventListener('dragstart', () => {
        draggedStory = { story, fromHighlightId: hl.id };
        draggedHighlightId = null;
      });
      card.addEventListener('dragend', () => {
        draggedStory = null;
      });

      grid.appendChild(card);
    });

    boardEl.appendChild(col);
  });
}

btnSave.addEventListener('click', async () => {
  const operations = computeOperations();
  if (operations.length === 0) return;

  btnSave.disabled = true;
  btnLoad.disabled = true;
  setStatus('statusSaving', operations.length);

  try {
    const res = await sendToInstagramTab({ action: 'APPLY_CHANGES', operations });
    if (!res?.success) throw new Error(res?.error || t().errNoResponse);

    initialHighlights = JSON.parse(JSON.stringify(currentHighlights));
    renderBoard();
    setStatus('statusSaved');
  } catch (err) {
    setStatus('statusSaveError', err.message);
  } finally {
    btnLoad.disabled = false;
    btnSave.disabled = computeOperations().length === 0;
  }
});
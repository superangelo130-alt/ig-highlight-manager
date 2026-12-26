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
    sidebarTitle: 'Highlights',
    hideSidebar: 'Hide sidebar',
    showSidebar: 'Show sidebar',
    reset: 'Reset',
    hide: 'Hide',
    show: 'Show',
    untitled: 'Untitled',
    storiesCount: n => `${n} ${n === 1 ? 'story' : 'stories'}`,
    moved: 'Moved',
    removed: 'Removed',
    newBadge: 'New',
    storyPreview: 'Story preview',
    storyPreviewLoading: 'Loading preview…',
    storyPreviewError: 'Could not load this story preview.',
    closePreview: 'Close preview',
    newHighlightBtn: '+ New highlight',
    newHighlightPlaceholder: 'Highlight name...',
    create: 'Create',
    cancel: 'Cancel',
    emptyDraftHint: 'Drag at least 1 story here to create this highlight',
    removeStoryTitle: 'Remove from highlight',
    undoRemoveTitle: 'Undo removal',
    deleteDraftTitle: 'Delete draft',
    statusIdle: 'Open instagram.com and click "Load".',
    statusLoading: 'Loading highlights...',
    statusLoaded: n => `Loaded ${n} highlight${n === 1 ? '' : 's'}. Reorder at the top or drag stories between collections.`,
    statusSaving: n => `Applying ${n} operation${n === 1 ? '' : 's'} (please wait a few seconds)...`,
    statusSaved: 'Changes applied! Reloading Instagram...',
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
    sidebarTitle: 'Raccolte',
    hideSidebar: 'Nascondi sidebar',
    showSidebar: 'Mostra sidebar',
    reset: 'Ripristina',
    hide: 'Nascondi',
    show: 'Mostra',
    untitled: 'Senza titolo',
    storiesCount: n => `${n} ${n === 1 ? 'storia' : 'storie'}`,
    moved: 'Spostata',
    removed: 'Rimossa',
    newBadge: 'Nuova',
    storyPreview: 'Anteprima storia',
    storyPreviewLoading: 'Caricamento anteprima…',
    storyPreviewError: 'Impossibile caricare l’anteprima della storia.',
    closePreview: 'Chiudi anteprima',
    newHighlightBtn: '+ Nuova raccolta',
    newHighlightPlaceholder: 'Nome raccolta...',
    create: 'Crea',
    cancel: 'Annulla',
    emptyDraftHint: 'Trascina qui almeno 1 storia per creare questa raccolta',
    removeStoryTitle: 'Rimuovi dalla raccolta',
    undoRemoveTitle: 'Annulla rimozione',
    deleteDraftTitle: 'Elimina bozza',
    statusIdle: 'Apri instagram.com e clicca su "Carica".',
    statusLoading: 'Caricamento storie in evidenza...',
    statusLoaded: n => `Caricate ${n} raccolte. Riordinale in cima o trascina le storie.`,
    statusSaving: n => `Applicazione di ${n} operazion${n === 1 ? 'e' : 'i'} in corso (attendi qualche secondo)...`,
    statusSaved: 'Modifiche applicate con successo! Ricaricamento di Instagram...',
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
let pendingRemovals = new Map(); // highlightId -> Set(storyId)
let draggedStory = null; // { story, fromHighlightId }
let draggedHighlightId = null;
let isReorderCollapsed = false;
let isSidebarVisible = true;
let storyPreviewRequestId = 0;

const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const btnLang = document.getElementById('btnLang');
const btnLoad = document.getElementById('btnLoad');
const btnSave = document.getElementById('btnSave');
const toolbarEl = document.getElementById('toolbar');
const btnNewHighlight = document.getElementById('btnNewHighlight');
const newHighlightForm = document.getElementById('newHighlightForm');
const newHighlightInput = document.getElementById('newHighlightInput');
const btnCreateHighlight = document.getElementById('btnCreateHighlight');
const btnCancelNewHighlight = document.getElementById('btnCancelNewHighlight');
const reorderSectionEl = document.getElementById('reorderSection');
const reorderTitleEl = document.getElementById('reorderTitle');
const reorderListEl = document.getElementById('reorderList');
const reorderHintEl = document.getElementById('reorderHint');
const btnResetOrder = document.getElementById('btnResetOrder');
const btnToggleReorder = document.getElementById('btnToggleReorder');
const btnToggleSidebar = document.getElementById('btnToggleSidebar');
const sidebarEl = document.getElementById('highlightSidebar');
const sidebarTitleEl = document.getElementById('sidebarTitle');
const sidebarContentEl = document.getElementById('sidebarContent');
const sidebarHighlightsEl = document.getElementById('sidebarHighlights');
const storyViewer = document.getElementById('storyViewer');
const storyViewerImage = document.getElementById('storyViewerImage');
const storyViewerLoadingEl = document.getElementById('storyViewerLoading');
const btnCloseStoryViewer = document.getElementById('btnCloseStoryViewer');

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
  btnNewHighlight.textContent = dict.newHighlightBtn;
  newHighlightInput.placeholder = dict.newHighlightPlaceholder;
  btnCreateHighlight.textContent = dict.create;
  btnCancelNewHighlight.textContent = dict.cancel;
  reorderTitleEl.textContent = dict.reorderTitle;
  btnResetOrder.textContent = dict.reset;
  btnToggleReorder.textContent = isReorderCollapsed ? dict.show : dict.hide;
  sidebarTitleEl.textContent = dict.sidebarTitle;
  sidebarEl.setAttribute('aria-label', dict.sidebarTitle);
  storyViewer.setAttribute('aria-label', dict.storyPreview);
  storyViewerLoadingEl.textContent = dict.storyPreviewLoading;
  btnCloseStoryViewer.setAttribute('aria-label', dict.closePreview);
  btnCloseStoryViewer.title = dict.closePreview;
  updateSidebarToggle();
  setStatus(lastStatus.key, lastStatus.arg);
}

function updateSidebarToggle() {
  const label = isSidebarVisible ? t().hideSidebar : t().showSidebar;
  btnToggleSidebar.textContent = isSidebarVisible ? '›' : '‹';
  btnToggleSidebar.title = label;
  btnToggleSidebar.setAttribute('aria-label', label);
  btnToggleSidebar.setAttribute('aria-expanded', String(isSidebarVisible));
}

function setSidebarVisible(visible) {
  isSidebarVisible = visible;
  sidebarEl.classList.toggle('hidden', currentHighlights.length === 0);
  sidebarEl.classList.toggle('collapsed', !visible);
  sidebarContentEl.hidden = !visible || currentHighlights.length === 0;
  updateSidebarToggle();
}

function openStoryPreview(preview, title) {
  const requestId = ++storyPreviewRequestId;
  storyViewerImage.hidden = true;
  storyViewerImage.removeAttribute('src');
  storyViewerImage.alt = `${t().storyPreview}: ${title}`;
  storyViewerLoadingEl.textContent = t().storyPreviewLoading;
  storyViewerLoadingEl.hidden = false;

  storyViewerImage.onload = () => {
    if (requestId !== storyPreviewRequestId || !storyViewer.open) return;
    storyViewerImage.hidden = false;
    storyViewerLoadingEl.hidden = true;
  };
  storyViewerImage.onerror = () => {
    if (requestId !== storyPreviewRequestId || !storyViewer.open) return;
    storyViewerLoadingEl.textContent = t().storyPreviewError;
    storyViewerLoadingEl.hidden = false;
  };

  storyViewer.showModal();
  storyViewerImage.src = preview;
}

function getRemovedSet(highlightId) {
  let set = pendingRemovals.get(highlightId);
  if (!set) {
    set = new Set();
    pendingRemovals.set(highlightId, set);
  }
  return set;
}

function isStoryPendingRemove(highlightId, storyId) {
  return pendingRemovals.get(highlightId)?.has(String(storyId)) === true;
}

function toggleStoryRemoval(highlightId, storyId) {
  const id = String(storyId);
  const set = getRemovedSet(highlightId);
  if (set.has(id)) {
    set.delete(id);
  } else {
    set.add(id);
  }
  renderBoard();
}

function clearStoryRemoval(highlightId, storyId) {
  pendingRemovals.get(highlightId)?.delete(String(storyId));
}

function showNewHighlightForm(show) {
  newHighlightForm.classList.toggle('hidden', !show);
  btnNewHighlight.classList.toggle('hidden', show);
  if (show) {
    newHighlightInput.value = '';
    newHighlightInput.focus();
  }
}

btnNewHighlight.addEventListener('click', () => showNewHighlightForm(true));
btnCancelNewHighlight.addEventListener('click', () => showNewHighlightForm(false));

newHighlightForm.addEventListener('submit', e => {
  e.preventDefault();
  const title = newHighlightInput.value.trim();
  if (!title) {
    newHighlightInput.focus();
    return;
  }

  const tempId = `temp:${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  currentHighlights.unshift({
    id: tempId,
    title,
    cover: '',
    isNew: true,
    items: []
  });

  showNewHighlightForm(false);
  renderBoard();
});

btnLang.addEventListener('click', () => {
  currentLang = currentLang === 'en' ? 'it' : 'en';
  localStorage.setItem(LANG_STORAGE_KEY, currentLang);
  applyStaticTranslations();
  renderBoard();
});

btnToggleSidebar.addEventListener('click', () => {
  setSidebarVisible(!isSidebarVisible);
});

btnCloseStoryViewer.addEventListener('click', () => storyViewer.close());
storyViewer.addEventListener('click', e => {
  if (e.target === storyViewer) storyViewer.close();
});
storyViewer.addEventListener('close', () => {
  storyPreviewRequestId++;
  storyViewerImage.onload = null;
  storyViewerImage.onerror = null;
  storyViewerImage.hidden = true;
  storyViewerImage.removeAttribute('src');
  storyViewerLoadingEl.hidden = true;
});

applyStaticTranslations();

async function getActiveInstagramTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url?.includes('instagram.com')) {
    throw new Error(t().errNotInstagram);
  }
  return tab;
}

// Send messages to the active Instagram tab
async function sendToInstagramTab(payload, targetTab = null) {
  const tab = targetTab || await getActiveInstagramTab();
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
    pendingRemovals = new Map();
    showNewHighlightForm(false);
    toolbarEl.classList.remove('hidden');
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
  const drafts = currentHighlights.filter(h => h.isNew);
  const restored = initialHighlights.map(h => byId.get(h.id)).filter(Boolean);
  currentHighlights = [...drafts, ...restored];
  renderBoard();
});

// Calcola le modifiche alle storie, le nuove raccolte e le chiamate minime per riordinare
function computeOperations() {
  const createOps = [];
  const storyOps = [];

  currentHighlights.forEach(curr => {
    const activeIds = curr.items
      .filter(i => !isStoryPendingRemove(curr.id, i.id))
      .map(i => String(i.id));

    if (curr.isNew) {
      if (activeIds.length > 0) {
        createOps.push({
          type: 'create',
          highlightId: curr.id,
          title: curr.title,
          added: [...new Set(activeIds)],
          removed: []
        });
      }
      return;
    }

    const orig = initialHighlights.find(h => h.id === curr.id);
    if (!orig) return;

    const origIds = new Set(orig.items.map(i => String(i.id)));
    const currIds = new Set(activeIds);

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

  const createdIds = new Set(createOps.map(op => op.highlightId));
  const origOrder = initialHighlights.map(h => h.id);
  const targetOrder = currentHighlights
    .filter(h => !h.isNew || createdIds.has(h.id))
    .map(h => h.id);

  const origNonDraftOrder = targetOrder.filter(id => !createdIds.has(id));
  const orderChanged =
    createOps.length > 0 ||
    origNonDraftOrder.some((id, idx) => id !== origOrder[idx]);

  const reorderOps = [];
  if (orderChanged && targetOrder.length > 0) {
    // Simula l'ordine risultante su IG dopo createOps + storyOps (ogni creazione/edit_reel sposta la raccolta in cima)
    let simOrder = [...origOrder];
    for (const op of createOps) {
      simOrder = [op.highlightId, ...simOrder.filter(id => id !== op.highlightId)];
    }
    for (const op of storyOps) {
      simOrder = [op.highlightId, ...simOrder.filter(id => id !== op.highlightId)];
    }

    // Trova il suffisso più lungo di targetOrder già nell'ordine relativo corretto in simOrder
    const simPos = new Map(simOrder.map((id, i) => [id, i]));
    let suffixStart = targetOrder.length;
    let nextPos = Infinity;
    for (let i = targetOrder.length - 1; i >= 0; i--) {
      const pos = simPos.get(targetOrder[i]);
      if (pos !== undefined && pos < nextPos) {
        nextPos = pos;
        suffixStart = i;
      } else {
        break;
      }
    }

    const byId = new Map(currentHighlights.map(h => [h.id, h]));
    for (let i = suffixStart - 1; i >= 0; i--) {
      const hl = byId.get(targetOrder[i]);
      // Instagram moves a highlight to the front when one of its existing stories is re-added.
      const storyToRefresh = hl?.items.find(item => !isStoryPendingRemove(hl.id, item.id));
      // An empty highlight cannot be refreshed through edit_reel without changing its contents.
      if (hl && storyToRefresh) {
        reorderOps.push({
          type: 'reorder',
          highlightId: hl.id,
          title: hl.title,
          added: storyToRefresh ? [String(storyToRefresh.id)] : [],
          removed: []
        });
      }
    }
  }

  return [...createOps, ...storyOps, ...reorderOps];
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

    const coverEl = hl.cover
      ? Object.assign(document.createElement('img'), { className: 'reorder-cover', src: hl.cover, alt: '' })
      : Object.assign(document.createElement('span'), { className: 'reorder-cover placeholder', textContent: '+' });

    const nameSpan = document.createElement('span');
    nameSpan.className = 'reorder-name';
    nameSpan.textContent = hl.title || t().untitled;
    nameSpan.title = hl.title || t().untitled;

    chip.append(indexSpan, coverEl, nameSpan);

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

function moveStoryToHighlight(story, sourceId, targetHighlight) {
  if (sourceId === targetHighlight.id) return false;

  const sourceHighlight = currentHighlights.find(h => h.id === sourceId);
  if (!sourceHighlight) return false;

  sourceHighlight.items = sourceHighlight.items.filter(i => String(i.id) !== String(story.id));
  clearStoryRemoval(sourceHighlight.id, story.id);

  if (!targetHighlight.items.some(i => String(i.id) === String(story.id))) {
    targetHighlight.items.push(story);
  }
  clearStoryRemoval(targetHighlight.id, story.id);

  if (targetHighlight.isNew && !targetHighlight.cover && story.thumb) {
    targetHighlight.cover = story.thumb;
  }

  return true;
}

function renderSidebar() {
  sidebarHighlightsEl.innerHTML = '';
  sidebarEl.classList.toggle('hidden', currentHighlights.length === 0);
  sidebarEl.classList.toggle('collapsed', !isSidebarVisible);
  sidebarContentEl.hidden = !isSidebarVisible || currentHighlights.length === 0;

  currentHighlights.forEach(hl => {
    const title = hl.title || t().untitled;
    const count = hl.items.filter(item => !isStoryPendingRemove(hl.id, item.id)).length;
    const target = document.createElement('button');
    target.type = 'button';
    target.className = 'sidebar-highlight';
    target.title = `${title} - ${t().storiesCount(count)}`;
    target.setAttribute('aria-label', target.title);

    const cover = hl.cover
      ? Object.assign(document.createElement('img'), { className: 'sidebar-cover', src: hl.cover, alt: '' })
      : Object.assign(document.createElement('span'), { className: 'sidebar-cover placeholder', textContent: '+' });
    const labels = document.createElement('span');
    labels.className = 'sidebar-labels';
    const name = document.createElement('span');
    name.className = 'sidebar-name';
    name.textContent = title;
    const countLabel = document.createElement('span');
    countLabel.className = 'sidebar-count';
    countLabel.textContent = t().storiesCount(count);
    labels.append(name, countLabel);
    target.append(cover, labels);

    target.addEventListener('click', () => {
      const column = [...boardEl.children].find(el => el.dataset.highlightId === String(hl.id));
      column?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    target.addEventListener('dragover', e => {
      if (!draggedStory) return;
      e.preventDefault();
      target.classList.add('drag-over');
    });
    target.addEventListener('dragleave', () => target.classList.remove('drag-over'));
    target.addEventListener('drop', e => {
      e.preventDefault();
      e.stopPropagation();
      target.classList.remove('drag-over');
      if (!draggedStory || !moveStoryToHighlight(draggedStory.story, draggedStory.fromHighlightId, hl)) return;
      draggedStory = null;
      renderBoard();
    });

    sidebarHighlightsEl.appendChild(target);
  });
}

function renderBoard() {
  boardEl.innerHTML = '';
  const pendingOps = computeOperations();
  btnSave.textContent = t().apply(pendingOps.length);
  btnSave.disabled = pendingOps.length === 0;
  renderReorderBar(pendingOps);
  renderSidebar();

  currentHighlights.forEach(hl => {
    const orig = initialHighlights.find(h => h.id === hl.id);
    const origIds = new Set(orig ? orig.items.map(i => String(i.id)) : []);
    const activeItems = hl.items.filter(i => !isStoryPendingRemove(hl.id, i.id));
    const removedCount = hl.items.length - activeItems.length;

    const col = document.createElement('div');
    col.className = 'highlight-col';
    col.dataset.highlightId = String(hl.id);
    if (hl.isNew) col.classList.add('is-new');

    const header = document.createElement('div');
    header.className = 'col-header';

    const coverEl = hl.cover
      ? Object.assign(document.createElement('img'), { className: 'col-cover', src: hl.cover, alt: '' })
      : Object.assign(document.createElement('div'), { className: 'col-cover placeholder', textContent: '+' });

    const titleSpan = document.createElement('span');
    titleSpan.className = 'col-title';
    titleSpan.textContent = hl.title || t().untitled;

    header.append(coverEl, titleSpan);

    if (hl.isNew) {
      const newBadge = document.createElement('span');
      newBadge.className = 'badge-new';
      newBadge.textContent = t().newBadge;
      header.appendChild(newBadge);
    }

    const countSpan = document.createElement('span');
    countSpan.className = 'col-count';
    countSpan.textContent = removedCount > 0
      ? `${t().storiesCount(activeItems.length)} (-${removedCount})`
      : t().storiesCount(activeItems.length);
    header.appendChild(countSpan);

    if (hl.isNew) {
      const delDraftBtn = document.createElement('button');
      delDraftBtn.className = 'btn-delete-draft';
      delDraftBtn.type = 'button';
      delDraftBtn.textContent = '×';
      delDraftBtn.title = t().deleteDraftTitle;
      delDraftBtn.addEventListener('click', () => {
        // Riporta eventuali storie spostate dentro la bozza nella raccolta originale
        hl.items.forEach(story => {
          const origOwner = initialHighlights.find(o => o.items.some(i => String(i.id) === String(story.id)));
          if (origOwner) {
            const target = currentHighlights.find(c => c.id === origOwner.id);
            if (target && !target.items.some(i => String(i.id) === String(story.id))) {
              target.items.push(story);
            }
          }
        });
        pendingRemovals.delete(hl.id);
        currentHighlights = currentHighlights.filter(h => h.id !== hl.id);
        renderBoard();
      });
      header.appendChild(delDraftBtn);
    }

    const grid = document.createElement('div');
    grid.className = 'stories-grid';

    col.append(header, grid);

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
      moveStoryToHighlight(draggedStory.story, draggedStory.fromHighlightId, hl);
      draggedStory = null;
      renderBoard();
    });

    if (hl.isNew && hl.items.length === 0) {
      const hint = document.createElement('div');
      hint.className = 'empty-hint';
      hint.textContent = t().emptyDraftHint;
      grid.appendChild(hint);
    }

    hl.items.forEach(story => {
      const isPendingRemove = isStoryPendingRemove(hl.id, story.id);
      const isNew = !origIds.has(String(story.id));

      const card = document.createElement('div');
      card.className = 'story-card';
      if (isPendingRemove) card.classList.add('pending-remove');
      card.draggable = !isPendingRemove;

      const img = document.createElement('img');
      img.src = story.thumb || '';
      img.alt = '';
      card.appendChild(img);

      if (isNew && !isPendingRemove) {
        const movedBadge = document.createElement('span');
        movedBadge.className = 'badge-moved';
        movedBadge.textContent = t().moved;
        card.appendChild(movedBadge);
      }

      if (isPendingRemove) {
        const removedBadge = document.createElement('span');
        removedBadge.className = 'badge-removed';
        removedBadge.textContent = t().removed;
        card.appendChild(removedBadge);
      }

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-remove-story';
      removeBtn.textContent = isPendingRemove ? '↺' : '×';
      removeBtn.title = isPendingRemove ? t().undoRemoveTitle : t().removeStoryTitle;
      removeBtn.addEventListener('click', e => {
        e.stopPropagation();
        toggleStoryRemoval(hl.id, story.id);
      });
      card.appendChild(removeBtn);

      card.addEventListener('dblclick', e => {
        const preview = story.preview || story.thumb;
        if (e.target.closest('.btn-remove-story') || !preview) return;
        openStoryPreview(preview, hl.title || t().untitled);
      });

      card.addEventListener('dragstart', e => {
        if (isPendingRemove) {
          e.preventDefault();
          return;
        }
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
    const tab = await getActiveInstagramTab();
    const res = await sendToInstagramTab({ action: 'APPLY_CHANGES', operations }, tab);
    if (!res?.success) throw new Error(res?.error || t().errNoResponse);

    const createdMap = res.createdMap || {};

    // Rimuovi definitivamente le storie marcate con la X e aggiorna gli ID delle raccolte create
    currentHighlights = currentHighlights.map(hl => {
      const activeItems = hl.items.filter(i => !isStoryPendingRemove(hl.id, i.id));
      const realId = createdMap[hl.id] || hl.id;
      return {
        ...hl,
        id: realId,
        isNew: hl.isNew && !createdMap[hl.id],
        items: activeItems
      };
    });

    pendingRemovals = new Map();
    initialHighlights = JSON.parse(JSON.stringify(currentHighlights.filter(h => !h.isNew)));
    renderBoard();
    setStatus('statusSaved');
    await chrome.tabs.reload(tab.id);
  } catch (err) {
    setStatus('statusSaveError', err.message);
  } finally {
    btnLoad.disabled = false;
    btnSave.disabled = computeOperations().length === 0;
  }
});

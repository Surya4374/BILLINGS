/**
 * Work Details & Dashboard — main application logic
 */
const App = (() => {
  let settings = Storage.getSettings();
  let editingId = null;
  let pendingCounter = null;
  let draftTimer = null;

  const els = {};

  function cacheElements() {
    els.documentNo = document.getElementById('documentNo');
    els.documentDate = document.getElementById('documentDate');
    els.partyName = document.getElementById('partyName');
    els.partyMobile = document.getElementById('partyMobile');
    els.partyAddress = document.getElementById('partyAddress');
    els.templeName = document.getElementById('templeName');
    els.templeAddress = document.getElementById('templeAddress');
    els.workPointsContainer = document.getElementById('workPointsContainer');
    els.totalAmount = document.getElementById('totalAmount');
    els.advanceAmount = document.getElementById('advanceAmount');
    els.remainingAmount = document.getElementById('remainingAmount');
    els.notes = document.getElementById('notes');
    els.documentPreview = document.getElementById('documentPreview');
    els.draftBadge = document.getElementById('draftBadge');
  }

  async function init() {
    cacheElements();
    settings = Storage.getSettings();
    await parseUrlParams();
    await initDashboard();
    initWorkDetailsForm();
    initNavigation();

    UI.initKeyboardShortcuts({
      save: saveDocument,
      print: () => PDF.printDocument()
    });
  }

  async function parseUrlParams() {
    const params = new URLSearchParams(window.location.search);

    if (params.get('edit')) {
      const doc = Storage.getDocumentById(params.get('edit'));
      if (doc) loadDocument(doc);
      return;
    }

    if (params.get('duplicate')) {
      const doc = Storage.getDocumentById(params.get('duplicate'));
      if (doc) loadDocument({ ...doc, id: null, documentNo: Storage.peekNextDocumentNumber() }, true);
      return;
    }

    const draft = Storage.getDraft();
    if (draft && !params.get('edit') && !params.get('duplicate')) {
      loadDraft(draft);
    } else {
      resetWorkDetailsForm(false);
    }

    if (location.hash === '#create') showSection('create');
    else showSection('dashboard');
  }

  function initNavigation() {
    document.querySelectorAll('[data-section]').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        const section = link.dataset.section;
        showSection(section);
        history.replaceState(null, '', section === 'create' ? '#create' : location.pathname);
      });
    });

    window.addEventListener('hashchange', () => {
      if (location.hash === '#create') showSection('create');
      else showSection('dashboard');
    });
  }

  function showSection(name) {
    document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
    document.getElementById(name + 'Section')?.classList.add('active');

    document.querySelectorAll('.sidebar-nav .nav-link').forEach(link => {
      link.classList.remove('active');
      const href = link.getAttribute('href') || '';
      if (name === 'create' && href.includes('#create')) link.classList.add('active');
      if (name === 'dashboard' && href === 'index.html') link.classList.add('active');
    });

    if (name === 'dashboard') initDashboard();
    if (name === 'create') updatePreview();
    if (window.innerWidth <= 768) UI.closeSidebar();
  }

  async function initDashboard() {
    const stats = await Storage.getDocumentStats();
    const map = {
      dashTotalDocuments: stats.totalDocuments,
      dashTotalAmount: UI.formatCurrency(stats.totalAmount),
      dashMonthlyAmount: UI.formatCurrency(stats.monthlyAmount),
      dashMonthlyDocs: stats.monthlyDocs
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    });

    renderRecentList('recentDocuments', await Storage.getRecentDocuments(5), doc => `
      <li>
        <div>
          <div class="item-name">${UI.escapeHtml(doc.documentNo)} — ${UI.escapeHtml(doc.partyName || 'Unknown')}</div>
          <div class="item-meta">${UI.formatDate(doc.date)}</div>
        </div>
        <span>${UI.formatCurrency(doc.totalAmount)}</span>
      </li>
    `, 'No documents yet', 'Create your first work details document', 'Create Document', '#create');
  }

  function renderRecentList(containerId, items, template, emptyTitle, emptyMsg, actionLabel, actionHref) {
    const container = document.getElementById(containerId);
    if (!container) return;
    if (!items.length) {
      UI.renderEmptyState(container, { title: emptyTitle, message: emptyMsg, actionLabel, actionHref });
      return;
    }
    container.innerHTML = `<ul class="widget-list">${items.map(template).join('')}</ul>`;
  }

  function initWorkDetailsForm() {
    document.getElementById('addWorkPoint')?.addEventListener('click', addWorkPoint);
    document.getElementById('saveDocument')?.addEventListener('click', saveDocument);
    document.getElementById('downloadPdf')?.addEventListener('click', () => PDF.downloadDocument(els.documentNo?.value));
    document.getElementById('printDocument')?.addEventListener('click', () => PDF.printDocument());
    document.getElementById('clearDraft')?.addEventListener('click', clearDraftAndReset);

    ['partyName', 'partyMobile', 'partyAddress', 'templeName', 'templeAddress', 'documentDate', 'notes'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', () => {
        updatePreview();
        scheduleDraft();
      });
    });

    [els.totalAmount, els.advanceAmount].forEach(el => {
      el?.addEventListener('input', () => {
        calculateRemaining();
        updatePreview();
        scheduleDraft();
      });
    });

    bindWorkPointEvents();
  }

  function resetWorkDetailsForm(newNumber = true) {
    editingId = null;
    pendingCounter = null;

    if (newNumber) {
      const gen = Storage.generateDocumentNumber();
      els.documentNo.value = gen.documentNo;
      pendingCounter = gen.nextCounter;
    }

    els.documentDate.value = new Date().toISOString().split('T')[0];
    els.partyName.value = '';
    els.partyMobile.value = '';
    els.partyAddress.value = '';
    els.templeName.value = '';
    els.templeAddress.value = '';
    els.totalAmount.value = '';
    els.advanceAmount.value = '';
    els.remainingAmount.value = '';
    els.notes.value = '';

    els.workPointsContainer.innerHTML = '';
    addWorkPoint();
    calculateRemaining();
    updatePreview();
    updateDraftBadge(false);
  }

  function addWorkPoint(value = '') {
    const item = document.createElement('div');
    item.className = 'work-point-item';
    item.innerHTML = `
      <div class="form-group">
        <input type="text" class="work-point-input" value="${UI.escapeHtml(value)}" placeholder="Enter work point (e.g., Garbhgrah Painting)">
        <button type="button" class="btn btn-danger btn-sm remove-work-point" style="margin-top:8px">Remove</button>
      </div>
    `;
    els.workPointsContainer.appendChild(item);
    bindWorkPointEvents();
  }

  function bindWorkPointEvents() {
    els.workPointsContainer.addEventListener('input', e => {
      if (e.target.classList.contains('work-point-input')) {
        updatePreview();
        scheduleDraft();
      }
    });

    els.workPointsContainer.addEventListener('click', e => {
      if (e.target.classList.contains('remove-work-point')) {
        const items = els.workPointsContainer.querySelectorAll('.work-point-item');
        if (items.length > 1) {
          e.target.closest('.work-point-item').remove();
          updatePreview();
          scheduleDraft();
        } else {
          UI.error('At least one work point is required.');
        }
      }
    });
  }

  function calculateRemaining() {
    const total = parseFloat(els.totalAmount?.value) || 0;
    const advance = parseFloat(els.advanceAmount?.value) || 0;
    const remaining = Math.max(0, total - advance);
    if (els.remainingAmount) els.remainingAmount.value = remaining.toFixed(2);
    return { total, advance, remaining };
  }

  function getWorkPoints() {
    const points = [];
    els.workPointsContainer.querySelectorAll('.work-point-input').forEach(input => {
      if (input.value.trim()) {
        points.push(input.value.trim());
      }
    });
    return points;
  }

  function collectFormData() {
    const amounts = calculateRemaining();
    return {
      id: editingId || 'doc_' + Date.now(),
      documentNo: els.documentNo.value,
      date: els.documentDate.value,
      partyName: els.partyName.value.trim(),
      partyMobile: els.partyMobile.value.trim(),
      partyAddress: els.partyAddress.value.trim(),
      templeName: els.templeName.value.trim(),
      templeAddress: els.templeAddress.value.trim(),
      workPoints: getWorkPoints(),
      totalAmount: amounts.total.toFixed(2),
      advanceAmount: amounts.advance.toFixed(2),
      remainingAmount: amounts.remaining.toFixed(2),
      notes: els.notes.value.trim()
    };
  }

  function updatePreview() {
    const data = collectFormData();
    if (els.documentPreview) {
      els.documentPreview.innerHTML = UI.renderDocumentPreviewHTML(data, settings);
    }
  }

  function validate(data) {
    if (!data.partyName) return 'Party name is required.';
    if (!data.date) return 'Date is required.';
    if (!data.workPoints.length) return 'Add at least one work point.';
    return null;
  }

  async function saveDocument() {
    const data = collectFormData();
    const err = validate(data);
    if (err) { UI.error(err); return; }

    if (!editingId) {
      const existing = Storage.getDocumentByNumber(data.documentNo);
      if (existing) {
        const gen = Storage.generateDocumentNumber();
        data.documentNo = gen.documentNo;
        pendingCounter = gen.nextCounter;
        els.documentNo.value = data.documentNo;
      }
    }

    try {
      Storage.saveDocument(data, !editingId);
    } catch (err) {
      UI.error(err.message || 'Failed to save document.');
      return;
    }

    if (!editingId && pendingCounter !== null) {
      Storage.commitDocumentNumber(pendingCounter);
    }

    Storage.clearDraft();
    updateDraftBadge(false);
    UI.success(editingId ? 'Document updated successfully!' : 'Document saved successfully!');

    if (editingId) {
      editingId = data.id;
    } else {
      resetWorkDetailsForm(true);
    }
  }

  function loadDocument(document, isDuplicate = false) {
    editingId = isDuplicate ? null : document.id;
    els.documentNo.value = document.documentNo;
    els.documentDate.value = document.date;
    els.partyName.value = document.partyName || '';
    els.partyMobile.value = document.partyMobile || '';
    els.partyAddress.value = document.partyAddress || '';
    els.templeName.value = document.templeName || '';
    els.templeAddress.value = document.templeAddress || '';
    els.totalAmount.value = document.totalAmount || '';
    els.advanceAmount.value = document.advanceAmount || '';
    els.notes.value = document.notes || '';

    els.workPointsContainer.innerHTML = '';
    (document.workPoints || []).forEach(point => addWorkPoint(point));
    if (!document.workPoints?.length) addWorkPoint();

    if (isDuplicate) {
      const gen = Storage.generateDocumentNumber();
      els.documentNo.value = gen.documentNo;
      pendingCounter = gen.nextCounter;
    } else if (document.id) {
      pendingCounter = null;
    }

    calculateRemaining();
    showSection('create');
    history.replaceState(null, '', '#create');
  }

  function scheduleDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      const data = collectFormData();
      if (data.partyName || data.workPoints.length) {
        Storage.saveDraft(data);
        updateDraftBadge(true);
      }
    }, 800);
  }

  function loadDraft(draft) {
    editingId = null;
    els.documentNo.value = draft.documentNo || Storage.peekNextDocumentNumber();
    const gen = Storage.generateDocumentNumber();
    pendingCounter = gen.nextCounter;
    els.documentDate.value = draft.date || new Date().toISOString().split('T')[0];
    els.partyName.value = draft.partyName || '';
    els.partyMobile.value = draft.partyMobile || '';
    els.partyAddress.value = draft.partyAddress || '';
    els.templeName.value = draft.templeName || '';
    els.templeAddress.value = draft.templeAddress || '';
    els.totalAmount.value = draft.totalAmount || '';
    els.advanceAmount.value = draft.advanceAmount || '';
    els.notes.value = draft.notes || '';

    els.workPointsContainer.innerHTML = '';
    (draft.workPoints || []).forEach(point => addWorkPoint(point));
    if (!draft.workPoints?.length) addWorkPoint();

    calculateRemaining();
    updateDraftBadge(true);
  }

  function updateDraftBadge(show) {
    if (els.draftBadge) els.draftBadge.classList.toggle('hidden', !show);
  }

  async function clearDraftAndReset() {
    const ok = await UI.confirm('Clear draft and reset the form?', 'Clear Draft');
    if (ok) {
      Storage.clearDraft();
      resetWorkDetailsForm(true);
      updateDraftBadge(false);
      UI.info('Draft cleared.');
    }
  }

  return { init, saveDocument, calculateRemaining, updatePreview };
})();

document.addEventListener('DOMContentLoaded', () => {
  App.init().catch(err => UI.error(err.message || 'Failed to load app.'));
});

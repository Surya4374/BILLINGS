/**
 * Centralized LocalStorage manager for Work Details Management System
 */
const Storage = (() => {
  const KEYS = {
    SETTINGS: 'dl_settings',
    DOCUMENTS: 'dl_documents',
    DOCUMENT_COUNTER: 'dl_documentCounter',
    DRAFT: 'dl_documentDraft',
    DARK_MODE: 'dl_darkMode',
    VERSION: 'dl_dataVersion'
  };

  const DATA_VERSION = 2;
  let migrated = false;

  function migrateOldData() {
    if (migrated) return;
    migrated = true;

    const oldSettings = localStorage.getItem('settings');
    if (oldSettings && !localStorage.getItem(KEYS.SETTINGS)) {
      try {
        localStorage.setItem(KEYS.SETTINGS, JSON.stringify({
          ...getDefaultSettings(),
          ...JSON.parse(oldSettings)
        }));
      } catch { /* ignore */ }
    }
  }

  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getDefaultSettings() {
    return {
      businessName: 'DHANNALAL KUMAWAT',
      ownerName: 'Dhannalal Kumawat',
      profession: 'Painter Artist',
      pan: '',
      mobile: '',
      address: '',
      signature: null,
      letterhead: null,
      letterheadEnabled: false
    };
  }

  function getSettings() {
    migrateOldData();
    return { ...getDefaultSettings(), ...get(KEYS.SETTINGS, {}) };
  }

  function saveSettings(settings) {
    set(KEYS.SETTINGS, settings);
  }

  function getDocuments() {
    return get(KEYS.DOCUMENTS, []);
  }

  function saveDocuments(documents) {
    set(KEYS.DOCUMENTS, documents);
  }

  function getDocumentById(id) {
    return getDocuments().find(d => d.id === id) || null;
  }

  function getDocumentByNumber(docNo) {
    return getDocuments().find(d => d.documentNo === docNo) || null;
  }

  function saveDocument(document, isNew = true) {
    const documents = getDocuments();
    if (isNew) {
      document.id = document.id || 'doc_' + Date.now();
      document.createdAt = document.createdAt || Date.now();
      documents.push(document);
    } else {
      const idx = documents.findIndex(d => d.id === document.id);
      if (idx >= 0) {
        documents[idx] = { ...documents[idx], ...document, updatedAt: Date.now() };
      }
    }
    saveDocuments(documents);
    return document;
  }

  function deleteDocument(id) {
    saveDocuments(getDocuments().filter(d => d.id !== id));
  }

  function getCounterData() {
    const year = new Date().getFullYear();
    const data = get(KEYS.DOCUMENT_COUNTER, {});
    if (data.year !== year) {
      return { year, counter: 0 };
    }
    return { year: data.year, counter: parseInt(data.counter, 10) || 0 };
  }

  function generateDocumentNumber() {
    const data = getCounterData();
    const next = data.counter + 1;
    return {
      documentNo: `WD-${data.year}-${String(next).padStart(4, '0')}`,
      nextCounter: next
    };
  }

  function commitDocumentNumber(nextCounter) {
    const data = getCounterData();
    set(KEYS.DOCUMENT_COUNTER, { year: data.year, counter: nextCounter });
  }

  function peekNextDocumentNumber() {
    return generateDocumentNumber().documentNo;
  }

  function getDraft() {
    return get(KEYS.DRAFT, null);
  }

  function saveDraft(draft) {
    set(KEYS.DRAFT, draft);
  }

  function clearDraft() {
    localStorage.removeItem(KEYS.DRAFT);
  }

  function isDarkMode() {
    return localStorage.getItem(KEYS.DARK_MODE) === 'true';
  }

  function setDarkMode(enabled) {
    localStorage.setItem(KEYS.DARK_MODE, enabled ? 'true' : 'false');
    document.documentElement.setAttribute('data-theme', enabled ? 'dark' : 'light');
  }

  async function getRecentDocuments(limit = 5) {
    const documents = getDocuments();
    return documents
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
      .slice(0, limit);
  }

  async function getDocumentStats() {
    const documents = getDocuments();
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let totalAmount = 0;
    let monthlyAmount = 0;
    const monthlyDocs = Array(12).fill(0);

    documents.forEach(doc => {
      const total = parseFloat(doc.totalAmount) || 0;
      totalAmount += total;
      const d = new Date(doc.date);
      if (!isNaN(d.getTime())) {
        const m = d.getMonth();
        const y = d.getFullYear();
        if (y === currentYear) {
          monthlyDocs[m]++;
          if (m === currentMonth) monthlyAmount += total;
        }
      }
    });

    return {
      totalDocuments: documents.length,
      totalAmount,
      monthlyAmount,
      monthlyDocs
    };
  }

  async function exportAllData() {
    return {
      version: DATA_VERSION,
      exportedAt: new Date().toISOString(),
      settings: getSettings(),
      documents: getDocuments(),
      documentCounter: get(KEYS.DOCUMENT_COUNTER, {}),
      darkMode: isDarkMode()
    };
  }

  async function importAllData(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid backup file format.');
    }
    if (data.settings) saveSettings({ ...getDefaultSettings(), ...data.settings });
    if (Array.isArray(data.documents)) saveDocuments(data.documents);
    if (data.documentCounter) set(KEYS.DOCUMENT_COUNTER, data.documentCounter);
    if (typeof data.darkMode === 'boolean') setDarkMode(data.darkMode);
    set(KEYS.VERSION, DATA_VERSION);
  }

  function numberToWords(num) {
    const n = Math.round(parseFloat(num) || 0);
    if (n === 0) return 'Zero Rupees Only';

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function twoDigits(v) {
      if (v < 20) return ones[v];
      return tens[Math.floor(v / 10)] + (v % 10 ? ' ' + ones[v % 10] : '');
    }

    function threeDigits(v) {
      if (v >= 100) {
        return ones[Math.floor(v / 100)] + ' Hundred' + (v % 100 ? ' ' + twoDigits(v % 100) : '');
      }
      return twoDigits(v);
    }

    let result = '';
    let remaining = n;

    if (remaining >= 10000000) {
      result += threeDigits(Math.floor(remaining / 10000000)) + ' Crore ';
      remaining %= 10000000;
    }
    if (remaining >= 100000) {
      result += threeDigits(Math.floor(remaining / 100000)) + ' Lakh ';
      remaining %= 100000;
    }
    if (remaining >= 1000) {
      result += threeDigits(Math.floor(remaining / 1000)) + ' Thousand ';
      remaining %= 1000;
    }
    if (remaining >= 100) {
      result += threeDigits(Math.floor(remaining / 100)) + ' Hundred ';
      remaining %= 100;
    }
    if (remaining > 0) {
      result += twoDigits(remaining) + ' ';
    }

    return result.trim() + ' Rupees Only';
  }

  return {
    KEYS,
    getSettings,
    saveSettings,
    getDefaultSettings,
    getDocuments,
    saveDocuments,
    getDocumentById,
    getDocumentByNumber,
    saveDocument,
    deleteDocument,
    generateDocumentNumber,
    commitDocumentNumber,
    peekNextDocumentNumber,
    getDraft,
    saveDraft,
    clearDraft,
    isDarkMode,
    setDarkMode,
    getRecentDocuments,
    getDocumentStats,
    exportAllData,
    importAllData,
    numberToWords
  };
})();

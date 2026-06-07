/**
 * Settings page — business info, signature, letterhead, backup & restore
 */
const SettingsPage = (() => {
  const TEXT_FIELDS = [
    'businessName', 'ownerName', 'profession', 'pan', 'mobile', 'address'
  ];

  const TOGGLE_FIELDS = [
    'letterheadEnabled'
  ];

  let signatureData = null;
  let letterheadData = null;

  function init() {
    migrateOldData();
    loadSettings();
    bindEvents();
  }

  function migrateOldData() {
    Storage.getSettings();
  }

  function loadSettings() {
    const settings = Storage.getSettings();
    TEXT_FIELDS.forEach(field => {
      const el = document.getElementById(field);
      if (el) el.value = settings[field] ?? '';
    });
    TOGGLE_FIELDS.forEach(field => {
      const el = document.getElementById(field);
      if (el) el.checked = settings[field] !== false;
    });

    signatureData = settings.signature;
    letterheadData = settings.letterhead;
    showPreview('signaturePreview', signatureData);
    showPreview('letterheadPreview', letterheadData);
  }

  function showPreview(id, data) {
    const img = document.getElementById(id);
    if (!img) return;
    if (data) {
      img.src = data;
      img.classList.remove('hidden');
    } else {
      img.classList.add('hidden');
      img.src = '';
    }
  }

  function bindEvents() {
    document.getElementById('saveSettings')?.addEventListener('click', saveSettings);
    document.getElementById('signatureInput')?.addEventListener('change', e => handleImageUpload(e, 'signature'));
    document.getElementById('letterheadInput')?.addEventListener('change', e => handleImageUpload(e, 'letterhead'));
    document.getElementById('exportData')?.addEventListener('click', exportData);
    document.getElementById('importDataBtn')?.addEventListener('click', () => document.getElementById('importFile').click());
    document.getElementById('importFile')?.addEventListener('change', importData);
  }

  function handleImageUpload(e, type) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { UI.error('Please select an image file.'); return; }
    if (file.size > 2 * 1024 * 1024) { UI.error('Image must be under 2MB.'); return; }

    const reader = new FileReader();
    reader.onload = () => {
      if (type === 'signature') {
        signatureData = reader.result;
        showPreview('signaturePreview', signatureData);
      } else if (type === 'letterhead') {
        letterheadData = reader.result;
        showPreview('letterheadPreview', letterheadData);
      }
    };
    reader.readAsDataURL(file);
  }

  function saveSettings() {
    const settings = Storage.getSettings();
    TEXT_FIELDS.forEach(field => {
      const el = document.getElementById(field);
      if (el) settings[field] = el.value;
    });
    TOGGLE_FIELDS.forEach(field => {
      const el = document.getElementById(field);
      if (el) settings[field] = el.checked;
    });
    settings.signature = signatureData;
    settings.letterhead = letterheadData;

    Storage.saveSettings(settings);
    UI.success('Settings saved successfully!');
  }

  async function exportData() {
    try {
      UI.showLoading('Exporting data...');
      const data = await Storage.exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `work-details-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      UI.success('Backup exported successfully!');
    } catch (err) {
      UI.error(err.message || 'Export failed.');
    } finally {
      UI.hideLoading();
    }
  }

  async function importData(e) {
    const file = e.target.files[0];
    if (!file) return;

    const ok = await UI.confirm(
      'Importing will replace all current data. Continue?',
      'Import Backup'
    );
    if (!ok) { e.target.value = ''; return; }

    UI.showLoading('Importing data...');
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await Storage.importAllData(data);
      loadSettings();
      UI.success('Data restored successfully!');
    } catch (err) {
      UI.error('Failed to import: ' + (err.message || 'Invalid file'));
    } finally {
      UI.hideLoading();
      e.target.value = '';
    }
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => SettingsPage.init());

/**
 * Saved Documents page — document list, search, view, edit, delete, duplicate, download PDF
 */
const SavedDocumentsPage = (() => {
  let allDocuments = [];

  function init() {
    loadDocuments();
    bindEvents();
  }

  function loadDocuments() {
    allDocuments = Storage.getDocuments();
    renderDocuments(allDocuments);
  }

  function bindEvents() {
    document.getElementById('searchInput')?.addEventListener('input', handleSearch);
    document.getElementById('closeViewModal')?.addEventListener('click', () => UI.closeModal('viewModal'));
    document.getElementById('downloadViewPdf')?.addEventListener('click', downloadViewPdf);
  }

  function handleSearch(e) {
    const query = e.target.value.toLowerCase().trim();
    if (!query) {
      renderDocuments(allDocuments);
      return;
    }

    const filtered = allDocuments.filter(doc =>
      doc.documentNo?.toLowerCase().includes(query) ||
      doc.partyName?.toLowerCase().includes(query) ||
      doc.templeName?.toLowerCase().includes(query)
    );
    renderDocuments(filtered);
  }

  function renderDocuments(documents) {
    const tbody = document.getElementById('documentsBody');
    const emptyState = document.getElementById('emptyState');
    const table = document.getElementById('documentsTable');

    if (!documents.length) {
      tbody.innerHTML = '';
      emptyState.classList.remove('hidden');
      table.classList.add('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    table.classList.remove('hidden');

    tbody.innerHTML = documents.map(doc => `
      <tr>
        <td><strong>${UI.escapeHtml(doc.documentNo)}</strong></td>
        <td>${UI.formatDate(doc.date)}</td>
        <td>${UI.escapeHtml(doc.partyName || '-')}</td>
        <td>${UI.escapeHtml(doc.templeName || '-')}</td>
        <td>${UI.formatCurrency(doc.totalAmount)}</td>
        <td>
          <div class="action-btns">
            <button type="button" class="btn btn-sm btn-info" onclick="SavedDocumentsPage.viewDocument('${doc.id}')" title="View">View</button>
            <button type="button" class="btn btn-sm btn-primary" onclick="SavedDocumentsPage.editDocument('${doc.id}')" title="Edit">Edit</button>
            <button type="button" class="btn btn-sm btn-warning" onclick="SavedDocumentsPage.duplicateDocument('${doc.id}')" title="Duplicate">Duplicate</button>
            <button type="button" class="btn btn-sm btn-success" onclick="SavedDocumentsPage.downloadPdf('${doc.id}')" title="Download PDF">PDF</button>
            <button type="button" class="btn btn-sm btn-danger" onclick="SavedDocumentsPage.deleteDocument('${doc.id}')" title="Delete">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  function viewDocument(id) {
    const doc = Storage.getDocumentById(id);
    if (!doc) return;

    const settings = Storage.getSettings();
    const previewHtml = UI.renderDocumentPreviewHTML(doc, settings);
    document.getElementById('viewModalBody').innerHTML = previewHtml;
    UI.openModal('viewModal');
  }

  function editDocument(id) {
    window.location.href = `index.html?edit=${id}#create`;
  }

  async function duplicateDocument(id) {
    const doc = Storage.getDocumentById(id);
    if (!doc) return;

    const newDoc = {
      ...doc,
      id: null,
      documentNo: Storage.peekNextDocumentNumber()
    };

    window.location.href = `index.html?duplicate=${id}#create`;
  }

  async function deleteDocument(id) {
    const ok = await UI.confirm('Are you sure you want to delete this document? This action cannot be undone.', 'Delete Document');
    if (!ok) return;

    Storage.deleteDocument(id);
    loadDocuments();
    UI.success('Document deleted successfully!');
  }

  async function downloadPdf(id) {
    const doc = Storage.getDocumentById(id);
    if (!doc) return;

    const settings = Storage.getSettings();
    const previewHtml = UI.renderDocumentPreviewHTML(doc, settings);
    const tempContainer = document.createElement('div');
    tempContainer.innerHTML = previewHtml;
    const previewElement = tempContainer.firstElementChild;
    document.body.appendChild(tempContainer);

    try {
      await PDF.generate(previewElement, doc.documentNo.replace(/[/\\?%*:|"<>]/g, '-') + '.pdf');
      UI.success('PDF downloaded successfully');
    } catch (err) {
      UI.error(err.message || 'PDF generation failed.');
    } finally {
      document.body.removeChild(tempContainer);
    }
  }

  function downloadViewPdf() {
    const previewElement = document.querySelector('#viewModalBody #printableInvoice');
    if (!previewElement) return;

    const docNo = previewElement.querySelector('.invoice-info p strong')?.textContent || 'Document';
    PDF.generate(previewElement, docNo.replace(/[/\\?%*:|"<>]/g, '-') + '.pdf')
      .then(() => UI.success('PDF downloaded successfully'))
      .catch(err => UI.error(err.message || 'PDF generation failed.'));
  }

  return {
    init,
    viewDocument,
    editDocument,
    duplicateDocument,
    deleteDocument,
    downloadPdf
  };
})();

document.addEventListener('DOMContentLoaded', () => SavedDocumentsPage.init());

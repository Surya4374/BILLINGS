/**
 * PDF export — captures the visible document preview exactly as shown on screen
 */
const PDF = (() => {
  function waitForImages(container) {
    const images = container.querySelectorAll('img');
    return Promise.all(Array.from(images).map(img => {
      if (img.complete) return Promise.resolve();
      return new Promise(resolve => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    }));
  }

  function findDocumentElement() {
    const inModal = document.querySelector('.modal.open #printableInvoice');
    if (inModal) return inModal;
    return document.getElementById('printableInvoice') ||
      document.querySelector('.invoice-preview-inner');
  }

  async function generate(element, filename) {
    if (typeof html2pdf === 'undefined') {
      throw new Error('PDF library not loaded. Please check your internet connection.');
    }

    element.scrollIntoView({ block: 'center' });
    await waitForImages(element);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

    const opt = {
      margin: [10, 10, 10, 10],
      filename: filename || 'Document.pdf',
      image: { type: 'jpeg', quality: 1 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: '#ffffff'
      },
      jsPDF: {
        unit: 'mm',
        format: 'a4',
        orientation: 'portrait'
      },
      pagebreak: {
        mode: ['avoid-all']
      }
    };

    await html2pdf().set(opt).from(element).save();
  }

  async function downloadDocument(documentNo) {
    const preview = findDocumentElement();
    if (!preview) {
      throw new Error('Document preview not found.');
    }

    const filename = (documentNo || 'Document').replace(/[/\\?%*:|"<>]/g, '-') + '.pdf';
    UI.showLoading('Generating PDF...');
    try {
      await generate(preview, filename);
      UI.success('PDF downloaded successfully');
    } catch (err) {
      UI.error(err.message || 'PDF generation failed.');
      throw err;
    } finally {
      UI.hideLoading();
    }
  }

  function printDocument() {
    if (findDocumentElement()) {
      document.body.classList.add('printing-invoice');
      const cleanup = () => {
        document.body.classList.remove('printing-invoice');
        window.removeEventListener('afterprint', cleanup);
      };
      window.addEventListener('afterprint', cleanup);
    }
    window.print();
  }

  return { generate, downloadDocument, printDocument, findDocumentElement };
})();



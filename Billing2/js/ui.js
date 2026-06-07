/**
 * Shared UI utilities: sidebar, toasts, modals, loading, confirm
 */
const UI = (() => {
  const NAV_ITEMS = [
    { href: 'index.html', icon: '&#9632;', label: 'Dashboard', page: 'dashboard' },
    { href: 'index.html#create', icon: '&#9998;', label: 'New Work Details', page: 'create' },
    { href: 'saved-documents.html', icon: '&#128196;', label: 'Saved Documents', page: 'saved-documents' },
    { href: 'settings.html', icon: '&#9881;', label: 'Settings', page: 'settings' }
  ];

  let toastContainer = null;
  let confirmResolve = null;
  let sidebarInitialized = false;

  function init() {
    if (document.documentElement.getAttribute('data-theme') === null) {
      Storage.setDarkMode(Storage.isDarkMode());
    }
    initSidebar();
    initToastContainer();
    initConfirmModal();
  }

  function initSidebar() {
    const sidebarEl = document.querySelector('.sidebar');
    if (!sidebarEl || sidebarInitialized) return;
    sidebarInitialized = true;

    const currentPage = document.body.dataset.page || '';
    const onIndex = /index\.html$/.test(location.pathname) || /\/$/.test(location.pathname) || location.pathname.endsWith('/Billing');
    const isCreateView = location.hash === '#create' || currentPage === 'create';
    const settings = Storage.getSettings();

    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.addEventListener('click', closeSidebar);
    document.body.appendChild(overlay);

    const hamburger = document.createElement('button');
    hamburger.className = 'hamburger';
    hamburger.setAttribute('aria-label', 'Toggle menu');
    hamburger.innerHTML = '<span></span><span></span><span></span>';
    hamburger.addEventListener('click', toggleSidebar);

    const topbar = document.querySelector('.topbar');
    if (topbar && !topbar.querySelector('.hamburger')) {
      topbar.prepend(hamburger);
    }

    const logoEl = sidebarEl.querySelector('.logo');
    if (logoEl) {
      logoEl.innerHTML = `
        <div class="logo-icon">${settings.logo ? `<img src="${settings.logo}" alt="Logo">` : 'DL'}</div>
        <h2>${escapeHtml(settings.businessName.split(' ').slice(0, 2).join(' ') || 'DL Billing')}</h2>
        <p>${escapeHtml(settings.profession || 'Painter Artist')}</p>
      `;
    }

    const navUl = sidebarEl.querySelector('.sidebar-nav') || sidebarEl.querySelector('ul');
    if (navUl) {
      navUl.className = 'sidebar-nav';
      navUl.innerHTML = NAV_ITEMS.map(item => {
        let isActive = false;
        if (onIndex) {
          if (item.page === 'dashboard') isActive = !isCreateView;
          if (item.page === 'create') isActive = isCreateView;
        } else {
          isActive = item.page === currentPage;
        }
        const activeClass = isActive ? ' active' : '';
        return `<li><a href="${item.href}" class="nav-link${activeClass}"><span class="nav-icon">${item.icon}</span>${item.label}</a></li>`;
      }).join('') + `
        <li class="nav-divider"></li>
        <li><button type="button" class="nav-link theme-toggle" id="themeToggle"><span class="nav-icon">&#9790;</span><span class="theme-label">${Storage.isDarkMode() ? 'Light Mode' : 'Dark Mode'}</span></button></li>
      `;
    }

    document.getElementById('themeToggle')?.addEventListener('click', () => {
      const next = !Storage.isDarkMode();
      Storage.setDarkMode(next);
      document.querySelector('.theme-label').textContent = next ? 'Light Mode' : 'Dark Mode';
    });

    navUl?.addEventListener('click', e => {
      if (e.target.closest('a.nav-link') && window.innerWidth <= 768) closeSidebar();
    });

    if (window.innerWidth <= 768) closeSidebar();
    window.addEventListener('resize', debounce(() => {
      if (window.innerWidth > 768) {
        document.body.classList.remove('sidebar-open');
      }
    }, 150));
  }

  function toggleSidebar() {
    document.body.classList.toggle('sidebar-open');
  }

  function closeSidebar() {
    document.body.classList.remove('sidebar-open');
  }

  function initToastContainer() {
    if (toastContainer) return;
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    toastContainer.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastContainer);
  }

  function toast(message, type = 'info', duration = 3500) {
    initToastContainer();
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `
      <span class="toast-icon">${type === 'success' ? '&#10003;' : type === 'error' ? '&#10007;' : '&#9432;'}</span>
      <span class="toast-msg">${escapeHtml(message)}</span>
      <button class="toast-close" aria-label="Close">&times;</button>
    `;
    toastContainer.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));

    const remove = () => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 300);
    };

    el.querySelector('.toast-close').addEventListener('click', remove);
    setTimeout(remove, duration);
  }

  function success(msg) { toast(msg, 'success'); }
  function error(msg) { toast(msg, 'error', 5000); }
  function info(msg) { toast(msg, 'info'); }

  function initConfirmModal() {
    if (document.getElementById('confirmModal')) return;
    const modal = document.createElement('div');
    modal.id = 'confirmModal';
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-content modal-sm">
        <h3 class="modal-title">Confirm</h3>
        <p class="modal-message"></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-action="cancel">Cancel</button>
          <button type="button" class="btn btn-danger" data-action="confirm">Confirm</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('.modal-backdrop').addEventListener('click', () => resolveConfirm(false));
    modal.querySelector('[data-action="cancel"]').addEventListener('click', () => resolveConfirm(false));
    modal.querySelector('[data-action="confirm"]').addEventListener('click', () => resolveConfirm(true));
  }

  function confirm(message, title = 'Confirm') {
    initConfirmModal();
    const modal = document.getElementById('confirmModal');
    modal.querySelector('.modal-title').textContent = title;
    modal.querySelector('.modal-message').textContent = message;
    modal.classList.add('open');
    return new Promise(resolve => { confirmResolve = resolve; });
  }

  function resolveConfirm(result) {
    document.getElementById('confirmModal')?.classList.remove('open');
    if (confirmResolve) {
      confirmResolve(result);
      confirmResolve = null;
    }
  }

  function showLoading(message = 'Loading...') {
    let loader = document.getElementById('globalLoader');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'globalLoader';
      loader.className = 'global-loader';
      loader.innerHTML = `<div class="loader-spinner"></div><p class="loader-text">${escapeHtml(message)}</p>`;
      document.body.appendChild(loader);
    } else {
      loader.querySelector('.loader-text').textContent = message;
    }
    loader.classList.add('show');
  }

  function hideLoading() {
    document.getElementById('globalLoader')?.classList.remove('show');
  }

  function openModal(id) {
    document.getElementById(id)?.classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  function renderEmptyState(container, { icon = '&#128196;', title, message, actionLabel, actionHref }) {
    if (!container) return;
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${icon}</div>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(message)}</p>
        ${actionLabel ? `<a href="${actionHref || '#'}" class="btn btn-primary">${escapeHtml(actionLabel)}</a>` : ''}
      </div>
    `;
  }

  function formatCurrency(amount) {
    const n = parseFloat(amount) || 0;
    return '₹ ' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function debounce(fn, delay) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function initKeyboardShortcuts(handlers = {}) {
    document.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 's') {
          e.preventDefault();
          handlers.save?.();
        }
        if (e.key === 'p') {
          e.preventDefault();
          handlers.print?.();
        }
        if (e.key === 'n') {
          e.preventDefault();
          window.location.href = 'index.html#create';
        }
      }
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal.open').forEach(m => m.classList.remove('open'));
        closeSidebar();
      }
    });
  }

  function renderDocumentPreviewHTML(document, settings) {
    const s = settings || Storage.getSettings();
    const workPoints = document.workPoints || [];
    const totalAmount = parseFloat(document.totalAmount) || 0;
    const advanceAmount = parseFloat(document.advanceAmount) || 0;
    const remainingAmount = parseFloat(document.remainingAmount) || 0;

    const workPointRows = workPoints.map((point, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(point)}</td>
      </tr>
    `).join('');

    return `
      <div class="invoice-preview-inner" id="printableInvoice">
        ${s.letterheadEnabled && s.letterhead ? `<img src="${s.letterhead}" class="letterhead-image" alt="Letterhead">` : ''}
        <div class="invoice-header">
          <h1>${escapeHtml(s.businessName)}</h1>
          <h3>${escapeHtml(s.profession)}</h3>
          <div class="invoice-header-details">
            ${s.pan ? `<p>PAN: <strong>${escapeHtml(s.pan)}</strong></p>` : ''}
            ${s.mobile ? `<p>Mobile: <strong>${escapeHtml(s.mobile)}</strong></p>` : ''}
            ${s.address ? `<p>Address: <strong>${escapeHtml(s.address)}</strong></p>` : ''}
          </div>
        </div>
        <div style="border-bottom: 2px solid var(--primary); margin: 20px 0;"></div>
        <div class="invoice-info">
          <div class="bill-to">
            <h4>Document Details</h4>
            <p>Document No: <strong>${escapeHtml(document.documentNo)}</strong></p>
            <p>Date: <strong>${formatDate(document.date)}</strong></p>
          </div>
        </div>
        <div class="invoice-info">
          <div class="bill-to">
            <h4>Party Details</h4>
            <p><strong>${escapeHtml(document.partyName || 'Party')}</strong></p>
            ${document.partyMobile ? `<p>Mobile: ${escapeHtml(document.partyMobile)}</p>` : ''}
            ${document.partyAddress ? `<p>${escapeHtml(document.partyAddress)}</p>` : ''}
          </div>
          <div class="invoice-meta">
            <h4>Temple Details</h4>
            <p><strong>${escapeHtml(document.templeName || '-')}</strong></p>
            ${document.templeAddress ? `<p>${escapeHtml(document.templeAddress)}</p>` : ''}
          </div>
        </div>
        <h4 style="margin: 20px 0 10px; color: var(--primary);">Work Details</h4>
        <table class="preview-table">
          <thead>
            <tr>
              <th style="width: 50px;">#</th>
              <th>Work Point</th>
            </tr>
          </thead>
          <tbody>${workPointRows || '<tr><td colspan="2" style="text-align:center">No work points</td></tr>'}</tbody>
        </table>
        <div class="invoice-summary">
          <div class="summary-rows">
            <div class="summary-row"><span>Total Contract Amount</span><span>${formatCurrency(totalAmount)}</span></div>
            <div class="summary-row"><span>Advance Received</span><span>${formatCurrency(advanceAmount)}</span></div>
            <div class="summary-row grand"><span>Remaining Amount</span><span>${formatCurrency(remainingAmount)}</span></div>
          </div>
        </div>
        ${document.notes ? `<div class="amount-words"><strong>Notes:</strong><p>${escapeHtml(document.notes)}</p></div>` : ''}
        ${s.signature ? `
          <div class="signature">
            <img src="${s.signature}" class="signature-img" alt="Signature">
            <p>Authorized Signature</p>
            <h3>${escapeHtml(s.ownerName)}</h3>
          </div>
        ` : ''}
        
      </div>
    `;
  }

  return {
    init,
    initSidebar,
    toggleSidebar,
    closeSidebar,
    toast,
    success,
    error,
    info,
    confirm,
    showLoading,
    hideLoading,
    openModal,
    closeModal,
    renderEmptyState,
    formatCurrency,
    formatDate,
    escapeHtml,
    debounce,
    initKeyboardShortcuts,
    renderDocumentPreviewHTML,
    NAV_ITEMS
  };
})();

document.addEventListener('DOMContentLoaded', () => UI.init());

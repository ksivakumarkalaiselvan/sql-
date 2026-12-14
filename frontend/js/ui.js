/* ==========================================================================
   NSCET CSE — Shared UI Utilities & Champagne Luxe Glass Interactions
   Provides: Toast notifications, confirmation dialogs, mobile sidebar toggle,
             ambient backdrop, mouse-following lighting, 3D card tilt & ripples
   ========================================================================== */

(function (window) {
  'use strict';

  function ensureToastContainer() {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }
    return container;
  }

  /**
   * Show a glassmorphic toast notification.
   * @param {Object} opts
   * @param {'success'|'error'|'warning'|'info'} [opts.type='info']
   * @param {string} opts.title
   * @param {string} [opts.message='']
   * @param {number} [opts.duration=3600]
   */
  function showToast({ type = 'info', title = 'Notice', message = '', duration = 3600 } = {}) {
    const container = ensureToastContainer();
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <div class="toast-accent"></div>
      <div class="toast-content">
        <div class="toast-title"></div>
        ${message ? '<div class="toast-message"></div>' : ''}
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
    `;

    toast.querySelector('.toast-title').textContent = title;
    if (message) {
      toast.querySelector('.toast-message').textContent = message;
    }

    const removeToast = () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(24px) scale(0.96)';
      toast.style.transition = 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('.toast-close').addEventListener('click', removeToast);
    container.appendChild(toast);

    if (duration > 0) {
      setTimeout(removeToast, duration);
    }
  }

  /**
   * Open a Promise-based confirmation dialog.
   * @param {Object} opts
   * @returns {Promise<boolean>}
   */
  function confirmDialog({
    title = 'Confirm Action',
    message = 'Are you sure you want to proceed?',
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    variant = 'danger'
  } = {}) {
    return new Promise((resolve) => {
      let backdrop = document.getElementById('global-confirm-modal');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'global-confirm-modal';
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
          <div class="modal-dialog modal-sm" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
            <div class="modal-header">
              <h3 id="confirm-modal-title"></h3>
              <button type="button" class="btn btn-ghost btn-icon" data-confirm-cancel aria-label="Close">&times;</button>
            </div>
            <div class="modal-body">
              <p id="confirm-modal-message" style="color: var(--text-secondary); font-size: 0.92rem;"></p>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-confirm-cancel></button>
              <button type="button" class="btn" data-confirm-ok></button>
            </div>
          </div>
        `;
        document.body.appendChild(backdrop);
      }

      const titleEl = backdrop.querySelector('#confirm-modal-title');
      const msgEl = backdrop.querySelector('#confirm-modal-message');
      const okBtn = backdrop.querySelector('[data-confirm-ok]');
      const cancelBtns = backdrop.querySelectorAll('[data-confirm-cancel]');

      titleEl.textContent = title;
      msgEl.textContent = message;
      okBtn.textContent = confirmText;
      okBtn.className = `btn ${variant === 'danger' ? 'btn-danger' : 'btn-primary'}`;
      cancelBtns[1].textContent = cancelText;

      const cleanup = (result) => {
        backdrop.classList.remove('open');
        okBtn.onclick = null;
        cancelBtns.forEach((btn) => { btn.onclick = null; });
        backdrop.onclick = null;
        document.removeEventListener('keydown', onKeyDown);
        resolve(result);
      };

      const onKeyDown = (e) => {
        if (e.key === 'Escape') cleanup(false);
      };

      okBtn.onclick = () => cleanup(true);
      cancelBtns.forEach((btn) => { btn.onclick = () => cleanup(false); });
      backdrop.onclick = (e) => {
        if (e.target === backdrop) cleanup(false);
      };
      document.addEventListener('keydown', onKeyDown);

      backdrop.classList.add('open');
    });
  }

  /**
   * Initialize responsive sidebar drawer controls if present on the page.
   */
  function initSidebarToggle() {
    const sidebar = document.querySelector('.sidebar');
    const backdrop = document.querySelector('.sidebar-backdrop');
    const openBtn = document.querySelector('[data-sidebar-toggle]');
    if (!sidebar || !openBtn) return;

    const closeSidebar = () => {
      sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.remove('open');
    };

    if (!openBtn.dataset.toggleBound) {
      openBtn.dataset.toggleBound = 'true';
      openBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        if (backdrop) backdrop.classList.toggle('open');
      });
    }

    if (backdrop && !backdrop.dataset.toggleBound) {
      backdrop.dataset.toggleBound = 'true';
      backdrop.addEventListener('click', closeSidebar);
    }
  }

  /**
   * Inject layered ambient orbs and cursor glow backdrop once per page.
   */
  function initAmbientBackdrop() {
    if (!document.body || document.querySelector('.ambient-backdrop')) return;

    const ambient = document.createElement('div');
    ambient.className = 'ambient-backdrop';
    ambient.setAttribute('aria-hidden', 'true');
    ambient.innerHTML = `
      <div class="ambient-orb ambient-orb-1"></div>
      <div class="ambient-orb ambient-orb-2"></div>
      <div class="ambient-orb ambient-orb-3"></div>
    `;

    const cursorGlow = document.createElement('div');
    cursorGlow.className = 'ambient-cursor-glow';
    cursorGlow.setAttribute('aria-hidden', 'true');

    document.body.prepend(cursorGlow);
    document.body.prepend(ambient);
  }

  /**
   * Initialize 60fps mouse-following lighting, subtle 3D card tilt, and button ripples.
   * Automatically skips heavy pointer effects on touch devices or reduced-motion mode.
   */
  function initGlassInteractions() {
    if (window.__smartLibGlassInit) return;
    window.__smartLibGlassInit = true;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasFinePointer = window.matchMedia('(pointer: fine)').matches;

    // Button ripple on pointerdown (lightweight, delegated)
    if (!prefersReducedMotion) {
      document.addEventListener('pointerdown', (e) => {
        const btn = e.target.closest('.btn');
        if (!btn || btn.disabled) return;

        const rect = btn.getBoundingClientRect();
        const ripple = document.createElement('span');
        ripple.className = 'glass-ripple';
        ripple.style.left = `${e.clientX - rect.left}px`;
        ripple.style.top = `${e.clientY - rect.top}px`;

        btn.appendChild(ripple);
        setTimeout(() => ripple.remove(), 580);
      }, { passive: true });
    }

    if (prefersReducedMotion || !hasFinePointer) {
      return;
    }

    const root = document.documentElement;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.25;
    let currentX = targetX;
    let currentY = targetY;
    let pointerX = targetX;
    let pointerY = targetY;
    let activeSurface = null;
    let activeTilt = null;
    let rafId = null;

    function clearTilt(el) {
      if (!el) return;
      el.style.transform = '';
    }

    function updateFrame() {
      const dx = targetX - currentX;
      const dy = targetY - currentY;
      currentX += dx * 0.14;
      currentY += dy * 0.14;

      const pctX = ((currentX / Math.max(1, window.innerWidth)) * 100).toFixed(2);
      const pctY = ((currentY / Math.max(1, window.innerHeight)) * 100).toFixed(2);
      root.style.setProperty('--mouse-x', `${pctX}%`);
      root.style.setProperty('--mouse-y', `${pctY}%`);

      if (activeSurface) {
        const rect = activeSurface.getBoundingClientRect();
        activeSurface.style.setProperty('--cx', `${(pointerX - rect.left).toFixed(1)}px`);
        activeSurface.style.setProperty('--cy', `${(pointerY - rect.top).toFixed(1)}px`);
      }

      if (activeTilt) {
        const rect = activeTilt.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const relX = (pointerX - rect.left) / rect.width - 0.5;
          const relY = (pointerY - rect.top) / rect.height - 0.5;
          const maxDeg = activeTilt.classList.contains('auth-card') ? 2.2 : 3.6;
          const rotateY = (relX * maxDeg * 2).toFixed(2);
          const rotateX = (-relY * maxDeg * 2).toFixed(2);
          activeTilt.style.transform =
            `perspective(960px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-3px) scale3d(1.01, 1.01, 1.01)`;
        }
      }

      if (Math.abs(dx) > 0.35 || Math.abs(dy) > 0.35) {
        rafId = window.requestAnimationFrame(updateFrame);
      } else {
        rafId = null;
      }
    }

    function scheduleFrame() {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateFrame);
      }
    }

    function resetActiveInteractions() {
      activeSurface = null;
      if (activeTilt) {
        clearTilt(activeTilt);
        activeTilt = null;
      }
    }

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;

      pointerX = e.clientX;
      pointerY = e.clientY;
      targetX = e.clientX;
      targetY = e.clientY;

      activeSurface = e.target.closest('.card, .stat-card, .card-glass, .auth-card, .modal-dialog, .btn');

      const nextTilt = e.target.closest('.stat-card, .auth-card, .admin-profile-card');
      if (activeTilt && activeTilt !== nextTilt) {
        clearTilt(activeTilt);
      }
      activeTilt = nextTilt;

      scheduleFrame();
    }, { passive: true });

    document.documentElement.addEventListener('mouseleave', resetActiveInteractions);
    window.addEventListener('blur', resetActiveInteractions);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initAmbientBackdrop();
    initSidebarToggle();
    initGlassInteractions();
  });

  window.LibraryUI = {
    showToast,
    confirmDialog,
    initSidebarToggle
  };
})(window);

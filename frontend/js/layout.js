/* ==========================================================================
   Smart Library Management System — Shared App Shell & Security Utilities
   ========================================================================== */

(function (window) {
  'use strict';

  const NAV_ITEMS = [
    {
      section: 'Overview',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          href: './dashboard.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'
        }
      ]
    },
    {
      section: 'Catalog & Members',
      items: [
        {
          id: 'books',
          label: 'Book Management',
          href: './books.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'
        },
        {
          id: 'students',
          label: 'Student Management',
          href: './students.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
        }
      ]
    },
    {
      section: 'Circulation & Finance',
      items: [
        {
          id: 'issue-books',
          label: 'Issue Books',
          href: './issue-books.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14"/><path d="M5 12h14"/></svg>'
        },
        {
          id: 'return-books',
          label: 'Return Books',
          href: './return-books.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>'
        },
        {
          id: 'fines',
          label: 'Fine Management',
          href: './fines.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M11 12l4 5"/><path d="M12 8a3 3 0 0 1 0 4"/></svg>'
        }
      ]
    },
    {
      section: 'Analytics',
      items: [
        {
          id: 'reports',
          label: 'Reports',
          href: './reports.html',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>'
        }
      ]
    }
  ];

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderShell({ activePage, title, subtitle }) {
    const session = window.LibraryApi.requireAuth();
    if (!session) return null;

    const { admin } = session;
    const sidebarTarget = document.getElementById('app-sidebar');
    const topbarTarget = document.getElementById('app-topbar');

    if (sidebarTarget) {
      const navHtml = NAV_ITEMS.map((group) => {
        const links = group.items
          .map((item) => {
            const isActive = item.id === activePage ? 'active' : '';
            return `
              <a href="${item.href}" class="nav-link ${isActive}">
                ${item.icon}
                <span>${escapeHtml(item.label)}</span>
              </a>
            `;
          })
          .join('');
        return `<div class="nav-section-label">${escapeHtml(group.section)}</div>${links}`;
      }).join('');

      const initials = admin.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();

      sidebarTarget.innerHTML = `
        <div class="sidebar-brand">
          <div class="sidebar-logo-plate">
            <img src="./assets/nscet-logo.png" alt="Nadar Saraswathi College of Engineering &amp; Technology" />
          </div>
          <div class="sidebar-brand-text">
            <h1>NSCET CSE</h1>
            <span>Library Control</span>
          </div>
        </div>
        <nav class="sidebar-nav" aria-label="Main navigation">
          ${navHtml}
        </nav>
        <div class="sidebar-footer">
          <div class="admin-profile-card">
            <div class="admin-avatar">${escapeHtml(initials || 'AD')}</div>
            <div class="admin-meta">
              <strong>${escapeHtml(admin.name)}</strong>
              <span>${escapeHtml(admin.role)}</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon" id="logout-btn" title="Sign Out" aria-label="Sign out">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
            </button>
          </div>
        </div>
      `;
    }

    if (topbarTarget) {
      topbarTarget.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="mobile-menu-btn" data-sidebar-toggle aria-label="Toggle navigation menu">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
              <line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="12" x2="21" y2="12"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
          <div class="page-heading">
            <h2>${escapeHtml(title)}</h2>
            <p>${escapeHtml(subtitle || '')}</p>
          </div>
        </div>
        <div class="topbar-right">
          <span class="topbar-pill">
            <span class="status-dot" aria-hidden="true"></span>
            NSCET CSE
          </span>
        </div>
      `;
    }

    window.LibraryUI.initSidebarToggle();

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        const ok = await window.LibraryUI.confirmDialog({
          title: 'Sign Out',
          message: 'End your current admin session and return to the login screen?',
          confirmText: 'Sign Out',
          cancelText: 'Stay',
          variant: 'danger'
        });
        if (ok) {
          await window.LibraryApi.logout();
          window.location.replace('./login.html');
        }
      });
    }

    return session;
  }

  window.LibraryLayout = {
    escapeHtml,
    renderShell
  };
})(window);

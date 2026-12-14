/* ==========================================================================
   Smart Library Management System — Dashboard Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  const { escapeHtml, renderShell } = window.LibraryLayout;
  const api = window.LibraryApi;
  const ui = window.LibraryUI;

  const session = renderShell({
    activePage: 'dashboard',
    title: 'Admin Dashboard',
    subtitle: 'Real-time overview of library inventory, circulation, and overdue status'
  });
  if (!session) return;

  async function loadDashboard() {
    try {
      const { stats, activities, overdueList } = await api.getDashboard();

      const kpiCards = [
        {
          label: 'Total Books',
          value: stats.totalBooks,
          meta: `${stats.totalTitles} unique titles in catalog`,
          color: 'indigo',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'
        },
        {
          label: 'Total Students',
          value: stats.totalStudents,
          meta: 'Registered active members',
          color: 'sky',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg>'
        },
        {
          label: 'Available Books',
          value: stats.availableBooks,
          meta: 'Copies ready for issue',
          color: 'emerald',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><polyline points="20 6 9 17 4 12"/></svg>'
        },
        {
          label: 'Issued Books',
          value: stats.issuedBooks,
          meta: 'Currently borrowed copies',
          color: 'amber',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'
        },
        {
          label: 'Overdue Books',
          value: stats.overdueBooks,
          meta: `₹${stats.pendingFines} pending overdue fines`,
          color: 'rose',
          icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
        }
      ];

      document.getElementById('dashboard-stats').innerHTML = kpiCards
        .map(
          (c) => `
          <article class="stat-card">
            <div class="stat-info">
              <span class="stat-label">${escapeHtml(c.label)}</span>
              <h3 class="stat-value">${escapeHtml(c.value)}</h3>
              <p class="stat-meta">${escapeHtml(c.meta)}</p>
            </div>
            <div class="stat-icon ${c.color}">${c.icon}</div>
          </article>
        `
        )
        .join('');

      const activityBadgeMap = {
        issue: { label: 'Issue', cls: 'badge-info' },
        return: { label: 'Return', cls: 'badge-success' },
        fine: { label: 'Fine', cls: 'badge-warning' },
        book: { label: 'Catalog', cls: 'badge-neutral' },
        student: { label: 'Member', cls: 'badge-neutral' }
      };

      const activitiesEl = document.getElementById('recent-activities');
      if (!activities.length) {
        activitiesEl.innerHTML = '<div class="empty-state"><strong>No recent activities</strong>Activities appear here as you manage books and loans.</div>';
      } else {
        activitiesEl.innerHTML = `
          <ul class="activity-list">
            ${activities
              .map((act) => {
                const badge = activityBadgeMap[act.type] || { label: 'Event', cls: 'badge-neutral' };
                return `
                  <li class="activity-item">
                    <div class="activity-item-main">
                      <span class="badge ${badge.cls}">${escapeHtml(badge.label)}</span>
                      <span class="activity-item-text">${escapeHtml(act.text)}</span>
                    </div>
                    <span class="activity-item-time">${escapeHtml(act.timestamp)}</span>
                  </li>
                `;
              })
              .join('')}
          </ul>
        `;
      }

      const overdueBody = document.getElementById('dashboard-overdue-body');
      if (!overdueList.length) {
        overdueBody.innerHTML = '<tr><td colspan="4" class="empty-state"><strong>All clear!</strong>No overdue books at the moment.</td></tr>';
      } else {
        overdueBody.innerHTML = overdueList
          .map(
            (item) => `
            <tr>
              <td><strong>${escapeHtml(item.bookName)}</strong></td>
              <td>${escapeHtml(item.studentName)}</td>
              <td><span class="badge badge-danger">${item.overdueDays} day(s)</span></td>
              <td><strong>₹${item.estimatedFine}</strong></td>
            </tr>
          `
          )
          .join('');
      }
    } catch (err) {
      ui.showToast({ type: 'error', title: 'Failed to Load Dashboard', message: err.message });
    }
  }

  loadDashboard();
})();

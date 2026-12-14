/* ==========================================================================
   Smart Library Management System — Frontend REST API Client
   Communicates with Express REST API endpoints using Bearer JWT auth.
   ========================================================================== */

(function (window) {
  'use strict';

  const TOKEN_KEY = 'smartlib_auth_token_v1';
  const ADMIN_KEY = 'smartlib_auth_admin_v1';

  const API_BASE = window.location.protocol === 'file:'
    ? 'http://localhost:5000/api'
    : '/api';

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY);
  }

  function getSession() {
    const token = getToken();
    const rawAdmin = sessionStorage.getItem(ADMIN_KEY);
    if (!token || !rawAdmin) return null;
    try {
      return { token, admin: JSON.parse(rawAdmin) };
    } catch {
      return null;
    }
  }

  function setSession(token, admin) {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(ADMIN_KEY);
  }

  function requireAuth() {
    const session = getSession();
    if (!session) {
      window.location.replace('./login.html');
      return null;
    }
    return session;
  }

  async function request(path, { method = 'GET', body = null, auth = true } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) {
      const token = getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });

    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (res.status === 401 && auth) {
      clearSession();
      window.location.replace('./login.html');
      throw new Error(data.message || 'Session expired. Please sign in again.');
    }

    if (!res.ok || data.success === false) {
      throw new Error(data.message || `Request failed (${res.status})`);
    }

    return data;
  }

  function todayIso() {
    return new Date().toISOString().split('T')[0];
  }

  window.LibraryApi = {
    todayIso,
    getSession,
    requireAuth,
    clearSession,

    async login(username, password) {
      const data = await request('/auth/login', {
        method: 'POST',
        body: { username, password },
        auth: false
      });
      setSession(data.token, data.admin);
      return data;
    },

    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' });
      } finally {
        clearSession();
      }
    },

    getHealth: () => request('/health', { auth: false }),
    getDashboard: () => request('/dashboard'),

    // Books
    getBooks: ({ search = '', category = '' } = {}) => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      const qs = params.toString();
      return request(`/books${qs ? `?${qs}` : ''}`);
    },
    addBook: (payload) => request('/books', { method: 'POST', body: payload }),
    updateBook: (id, payload) => request(`/books/${id}`, { method: 'PUT', body: payload }),
    deleteBook: (id) => request(`/books/${id}`, { method: 'DELETE' }),

    // Students
    getStudents: ({ search = '' } = {}) => {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      const qs = params.toString();
      return request(`/students${qs ? `?${qs}` : ''}`);
    },
    addStudent: (payload) => request('/students', { method: 'POST', body: payload }),
    updateStudent: (id, payload) => request(`/students/${id}`, { method: 'PUT', body: payload }),
    deleteStudent: (id) => request(`/students/${id}`, { method: 'DELETE' }),
    getStudentHistory: (id) => request(`/students/${id}/history`),

    // Circulation
    getIssues: ({ status = '', search = '' } = {}) => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (search) params.set('search', search);
      const qs = params.toString();
      return request(`/issues${qs ? `?${qs}` : ''}`);
    },
    issueBook: (payload) => request('/issues', { method: 'POST', body: payload }),
    returnBook: (issueId, returnDate) =>
      request(`/returns/${issueId}`, { method: 'POST', body: { returnDate } }),

    // Fines
    getFines: ({ status = '' } = {}) => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      const qs = params.toString();
      return request(`/fines${qs ? `?${qs}` : ''}`);
    },
    updateFineRate: (finePerDay) =>
      request('/fines/config', { method: 'PUT', body: { finePerDay } }),
    payFine: (fineId, paymentMethod) =>
      request(`/fines/${fineId}/pay`, { method: 'POST', body: { paymentMethod } }),

    // Reports
    getReport: (type) => request(`/reports/${encodeURIComponent(type)}`)
  };
})(window);

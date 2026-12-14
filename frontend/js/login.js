/* ==========================================================================
   Smart Library Management System — Admin Login Controller (REST API)
   ========================================================================== */

(function () {
  'use strict';

  if (window.LibraryApi.getSession()) {
    window.location.replace('./dashboard.html');
    return;
  }

  const form = document.getElementById('login-form');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const toggleBtn = document.getElementById('toggle-password');
  const submitBtn = document.getElementById('login-submit-btn');

  toggleBtn.addEventListener('click', () => {
    const isHidden = passwordInput.type === 'password';
    passwordInput.type = isHidden ? 'text' : 'password';
    toggleBtn.textContent = isHidden ? 'Hide' : 'Show';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      await window.LibraryApi.login(usernameInput.value, passwordInput.value);
      window.LibraryUI.showToast({
        type: 'success',
        title: 'Authenticated',
        message: 'Redirecting to the admin dashboard...'
      });
      setTimeout(() => window.location.replace('./dashboard.html'), 300);
    } catch (err) {
      window.LibraryUI.showToast({
        type: 'error',
        title: 'Sign-In Failed',
        message: err.message
      });
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In to Dashboard';
    }
  });
})();

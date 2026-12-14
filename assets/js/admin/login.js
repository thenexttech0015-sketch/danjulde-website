(function () {
  const form = document.querySelector('#staff-login-form');
  const status = document.querySelector('#staff-login-status');
  const tokenKey = 'danjulde_admin_access_token';
  const noticeKey = 'danjulde_staff_login_notice';

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  const notice = sessionStorage.getItem(noticeKey);
  if (notice) {
    setStatus(notice, true);
    sessionStorage.removeItem(noticeKey);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus('Signing in…');
    try {
      const session = await window.DanjuldeSupabase.signIn(
        document.querySelector('#staff-email-input').value.trim(),
        document.querySelector('#staff-password-input').value
      );
      const role = session.user.app_metadata?.role;
      if (!['admin', 'secretary', 'agent'].includes(role)) {
        throw new Error('This account is not authorized to access the staff dashboard.');
      }
      sessionStorage.setItem(tokenKey, session.access_token);
      window.location.assign(role === 'agent' ? 'agent.html' : 'admin.html');
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      button.disabled = false;
    }
  });
})();

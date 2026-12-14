(function () {
  const form = document.querySelector('#login-form');
  const status = document.querySelector('#login-status');
  const tokenKey = 'danjulde_customer_access_token';
  const pendingLinkKey = 'danjulde_pending_whatsapp_url';

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus('Signing in…');
    try {
      const session = await window.DanjuldeSupabase.signIn(
        document.querySelector('#login-email').value.trim(),
        document.querySelector('#login-password').value
      );
      const role = session.user.app_metadata?.role || '';
      if (role !== 'customer') {
        throw new Error(role === 'admin' || role === 'secretary'
          ? 'This is a staff account. Sign in through the staff login page.'
          : 'This account does not have the Customer role. Contact an administrator.');
      }
      sessionStorage.setItem(tokenKey, JSON.stringify(session));
      const savedLink = sessionStorage.getItem(pendingLinkKey);
      sessionStorage.removeItem(pendingLinkKey);
      let pendingLink = '';
      try {
        const destination = new URL(savedLink);
        if (destination.protocol === 'https:' && destination.hostname === 'wa.me') {
          pendingLink = destination.href;
        }
      } catch {
        pendingLink = '';
      }
      window.location.assign(pendingLink || 'index.html#all-products');
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      button.disabled = false;
    }
  });
})();

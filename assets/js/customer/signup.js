(function () {
  const form = document.querySelector('#signup-form');
  const status = document.querySelector('#signup-status');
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
    setStatus('Creating your account…');
    try {
      const email = document.querySelector('#signup-email').value.trim();
      const password = document.querySelector('#signup-password').value;
      const result = await window.DanjuldeSupabase.signUp(email, password);
      if (!result.access_token) {
        setStatus('Account created. Confirm your email, then sign in.');
        form.reset();
        return;
      }

      const session = await window.DanjuldeSupabase.signIn(email, password);
      if (session.user.app_metadata?.role !== 'customer') {
        throw new Error('Your account was created, but Customer access is not available yet. Contact an administrator.');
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

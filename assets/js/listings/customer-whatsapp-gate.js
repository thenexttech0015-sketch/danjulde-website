(function () {
  const tokenKey = 'danjulde_customer_access_token';
  const pendingLinkKey = 'danjulde_pending_whatsapp_url';

  function getCustomerLoginRoute() {
    const saved = sessionStorage.getItem(tokenKey);
    if (!saved) return 'signup.html';
    try {
      const session = JSON.parse(saved);
      const expiresAt = Number(session.expires_at || 0) * 1000;
      if (
        session.user?.app_metadata?.role === 'customer'
        && session.access_token
        && expiresAt > Date.now()
      ) {
        return null;
      }
      sessionStorage.removeItem(tokenKey);
      return session.user?.app_metadata?.role === 'customer' ? 'login.html' : 'signup.html';
    } catch {
      sessionStorage.removeItem(tokenKey);
      return 'login.html';
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href*="wa.me/"]');
    if (!link) return;

    const loginRoute = getCustomerLoginRoute();
    if (!loginRoute) return;

    event.preventDefault();
    const destination = new URL(link.href);
    if (destination.protocol !== 'https:' || destination.hostname !== 'wa.me') return;

    sessionStorage.setItem(pendingLinkKey, destination.href);
    window.location.assign(loginRoute);
  });
})();

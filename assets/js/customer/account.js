(function () {
  const tokenKey = 'danjulde_customer_access_token';
  const authPanel = document.querySelector('#auth-panel');
  const customerPanel = document.querySelector('#customer-panel');
  const requestsPanel = document.querySelector('#requests-panel');
  const requestList = document.querySelector('#request-list');
  const historyStatus = document.querySelector('#history-status');
  const authStatus = document.querySelector('#auth-status');
  let session = null;

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.dataset.error = String(isError);
  }

  function setAuthenticatedView(isAuthenticated) {
    authPanel.classList.toggle('hidden', isAuthenticated);
    customerPanel.classList.toggle('hidden', !isAuthenticated);
    requestsPanel.classList.toggle('hidden', !isAuthenticated);
  }

  async function loadRequests() {
    setStatus(historyStatus, 'Loading your requests…');
    try {
      const query = new URLSearchParams({
        select: 'id,service_type,subject,details,status,created_at',
        user_id: `eq.${session.user.id}`,
        order: 'created_at.desc'
      });
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/customer_requests?${query}`, {
        headers: window.DanjuldeSupabase.headers(session.access_token)
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const requests = await response.json();
      requestList.replaceChildren();

      if (requests.length === 0) {
        setStatus(historyStatus, 'You have not submitted any requests yet.');
        return;
      }

      async function loadListings() {
        const select = document.querySelector('#request-listing');
        const response = await fetch(
          `${window.DanjuldeSupabase.url}/rest/v1/listings?select=id,title,category&status=eq.published&order=title.asc`,
          { headers: window.DanjuldeSupabase.headers('') }
        );
        if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
        for (const listing of await response.json()) {
          const option = document.createElement('option');
          option.value = String(listing.id);
          option.textContent = `${listing.title} (${listing.category.replaceAll('-', ' ')})`;
          select.append(option);
        }
      }

      setStatus(historyStatus, '');
      for (const request of requests) {
        const card = document.createElement('article');
        card.className = 'request-card';
        const title = document.createElement('h3');
        title.textContent = request.subject;
        const service = document.createElement('p');
        service.textContent = `${request.service_type.replace('-', ' ')} · ${request.status.replace('-', ' ')}`;
        const details = document.createElement('p');
        details.textContent = request.details;
        const created = document.createElement('small');
        created.textContent = new Date(request.created_at).toLocaleString();
        card.append(title, service, details, created);
        requestList.append(card);
      }
    } catch (error) {
      setStatus(historyStatus, `Could not load your requests: ${error.message}`, true);
    }
  }

  async function activateCustomer(nextSession) {
    session = nextSession;
    sessionStorage.setItem(tokenKey, JSON.stringify(session));
    document.querySelector('#customer-email').textContent = session.user.email;
    setAuthenticatedView(true);
    await loadRequests();
  }

  document.querySelector('#sign-out').addEventListener('click', () => {
    session = null;
    sessionStorage.removeItem(tokenKey);
    requestList.replaceChildren();
    setAuthenticatedView(false);
  });

  window.DanjuldeCustomer = {
    getSession: () => session,
    setStatus,
    refreshRequests: loadRequests
  };

  async function restoreSession() {
    try {
      await loadListings();
    } catch (error) {
      setStatus(authStatus, `Could not load available listings: ${error.message}`, true);
    }
    const saved = sessionStorage.getItem(tokenKey);
    if (!saved) {
      setAuthenticatedView(false);
      return;
    }
    try {
      const savedSession = JSON.parse(saved);
      const user = await window.DanjuldeSupabase.getUser(savedSession.access_token);
      if (user.app_metadata?.role !== 'customer') {
        throw new Error('Customer access is no longer available.');
      }
      await activateCustomer({ ...savedSession, user });
    } catch (error) {
      session = null;
      sessionStorage.removeItem(tokenKey);
      setAuthenticatedView(false);
      setStatus(authStatus, `Please sign in again: ${error.message}`, true);
    }
  }

  restoreSession();
})();

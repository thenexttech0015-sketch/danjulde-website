(function () {
  const tokenKey = 'danjulde_customer_access_token';
  const authPanel = document.querySelector('#auth-panel');
  const customerPanel = document.querySelector('#customer-panel');
  const enquiryPanel = document.querySelector('#enquiry-panel');
  const requestsPanel = document.querySelector('#requests-panel');
  const requestList = document.querySelector('#request-list');
  const historyStatus = document.querySelector('#history-status');
  const authStatus = document.querySelector('#auth-status');
  const requestListing = document.querySelector('#request-listing');
  const profileForm = document.querySelector('#customer-profile-form');
  const profileName = document.querySelector('#customer-name-input');
  const profilePhone = document.querySelector('#customer-phone-input');
  const profileStatus = document.querySelector('#customer-profile-status');
  const profileToggle = document.querySelector('#profile-toggle');
  const profilePanel = document.querySelector('#customer-profile-panel');
  let session = null;

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.dataset.error = String(isError);
  }

  function getRestoreErrorMessage(error) {
    if (/invalid jwt|token is malformed|invalid number of segments/i.test(error.message)) {
      return 'Your sign-in session is invalid or has expired. Please sign in again.';
    }
    return `Please sign in again: ${error.message}`;
  }

  function setAuthenticatedView(isAuthenticated) {
    authPanel.classList.toggle('hidden', isAuthenticated);
    customerPanel.classList.toggle('hidden', !isAuthenticated);
    enquiryPanel.classList.toggle('hidden', !isAuthenticated);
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
    const fullName = session.user.user_metadata?.full_name?.trim() || '';
    document.querySelector('#customer-name').textContent = fullName || 'Customer';
    profileName.value = fullName;
    profilePhone.value = session.user.user_metadata?.phone || '';
    document.querySelector('#customer-email').textContent = session.user.email;
    setAuthenticatedView(true);
    await loadRequests();
  }

  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!session) {
      setStatus(profileStatus, 'Please sign in again before updating your name.', true);
      return;
    }

    const button = profileForm.querySelector('button[type="submit"]');
    const fullName = profileName.value.trim();
    const phone = profilePhone.value.trim();
    button.disabled = true;
    setStatus(profileStatus, 'Saving your profile…');
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/auth/v1/user`, {
        method: 'PUT',
        headers: window.DanjuldeSupabase.headers(session.access_token, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({
          data: {
            ...session.user.user_metadata,
            full_name: fullName,
            phone
          }
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      session.user = await response.json();
      sessionStorage.setItem(tokenKey, JSON.stringify(session));
      document.querySelector('#customer-name').textContent = session.user.user_metadata?.full_name || fullName;
      setStatus(profileStatus, 'Your profile has been saved.');
    } catch (error) {
      setStatus(profileStatus, `Could not save your name: ${error.message}`, true);
    } finally {
      button.disabled = false;
    }
  });

  profileToggle.addEventListener('click', () => {
    const isExpanded = profileToggle.getAttribute('aria-expanded') === 'true';
    profileToggle.setAttribute('aria-expanded', String(!isExpanded));
    profilePanel.classList.toggle('hidden', isExpanded);
  });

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
      setStatus(authStatus, getRestoreErrorMessage(error), true);
    }
  }

  restoreSession();
})();

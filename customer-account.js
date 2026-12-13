const ACCOUNT_SUPABASE_URL = 'https://iorezlnnzfppdjbissgz.supabase.co';
const ACCOUNT_SUPABASE_ANON_KEY = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';
const CUSTOMER_TOKEN_KEY = 'danjulde_customer_access_token';

const authPanel = document.querySelector('#auth-panel');
const customerPanel = document.querySelector('#customer-panel');
const requestsPanel = document.querySelector('#requests-panel');
const loginForm = document.querySelector('#login-form');
const signupForm = document.querySelector('#signup-form');
const requestForm = document.querySelector('#request-form');
const requestList = document.querySelector('#request-list');
let customerSession = null;

document.querySelector('.year').textContent = new Date().getFullYear();

function showStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function setAuthenticatedView(isAuthenticated) {
  authPanel.classList.toggle('hidden', isAuthenticated);
  customerPanel.classList.toggle('hidden', !isAuthenticated);
  requestsPanel.classList.toggle('hidden', !isAuthenticated);
}

function apiHeaders(token = customerSession?.access_token) {
  return {
    apikey: ACCOUNT_SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token || ACCOUNT_SUPABASE_ANON_KEY}`,
    Accept: 'application/json'
  };
}

async function getError(response) {
  const text = await response.text();
  try {
    const body = JSON.parse(text);
    return new Error(body.msg || body.message || body.error_description || body.error || text);
  } catch {
    return new Error(text || `Supabase returned ${response.status}`);
  }
}

async function authenticate(email, password) {
  const response = await fetch(`${ACCOUNT_SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: ACCOUNT_SUPABASE_ANON_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });
  if (!response.ok) throw await getError(response);
  const session = await response.json();
  const userResponse = await fetch(`${ACCOUNT_SUPABASE_URL}/auth/v1/user`, {
    headers: apiHeaders(session.access_token)
  });
  if (!userResponse.ok) throw await getError(userResponse);
  const user = await userResponse.json();
  const role = user.app_metadata?.role || '';
  if (role !== 'customer') {
    throw new Error(role === 'admin' || role === 'secretary'
      ? 'This is a staff account. Sign in through the staff card editor.'
      : 'This account does not have the Customer role. Contact an administrator.');
  }
  return { ...session, user };
}

async function loadRequests() {
  const historyStatus = document.querySelector('#history-status');
  showStatus(historyStatus, 'Loading your requests…');
  try {
    const query = new URLSearchParams({
      select: 'id,service_type,subject,details,status,created_at',
      user_id: `eq.${customerSession.user.id}`,
      order: 'created_at.desc'
    });
    const response = await fetch(`${ACCOUNT_SUPABASE_URL}/rest/v1/customer_requests?${query}`, {
      headers: apiHeaders()
    });
    if (!response.ok) throw await getError(response);
    const requests = await response.json();
    requestList.replaceChildren();

    if (requests.length === 0) {
      showStatus(historyStatus, 'You have not submitted any requests yet.');
      return;
    }

    showStatus(historyStatus, '');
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
    showStatus(historyStatus, `Could not load your requests: ${error.message}`, true);
  }
}

async function activateCustomer(session) {
  customerSession = session;
  sessionStorage.setItem(CUSTOMER_TOKEN_KEY, JSON.stringify(session));
  document.querySelector('#customer-email').textContent = session.user.email;
  setAuthenticatedView(true);
  await loadRequests();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showStatus(document.querySelector('#login-status'), 'Signing in…');
  try {
    const session = await authenticate(
      document.querySelector('#login-email').value.trim(),
      document.querySelector('#login-password').value
    );
    await activateCustomer(session);
    showStatus(document.querySelector('#login-status'), '');
  } catch (error) {
    showStatus(document.querySelector('#login-status'), error.message, true);
  } finally {
    button.disabled = false;
  }
});

signupForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = signupForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showStatus(document.querySelector('#signup-status'), 'Creating your account…');
  try {
    const response = await fetch(`${ACCOUNT_SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        apikey: ACCOUNT_SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: document.querySelector('#signup-email').value.trim(),
        password: document.querySelector('#signup-password').value
      })
    });
    if (!response.ok) throw await getError(response);
    const result = await response.json();
    if (!result.access_token) {
      showStatus(document.querySelector('#signup-status'), 'Account created. Confirm your email, then sign in.');
      signupForm.reset();
      return;
    }
    const session = await authenticate(
      document.querySelector('#signup-email').value.trim(),
      document.querySelector('#signup-password').value
    );
    await activateCustomer(session);
    showStatus(document.querySelector('#signup-status'), '');
  } catch (error) {
    showStatus(document.querySelector('#signup-status'), error.message, true);
  } finally {
    button.disabled = false;
  }
});

requestForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!customerSession) {
    showStatus(document.querySelector('#request-status'), 'Sign in again before submitting a request.', true);
    return;
  }
  const button = requestForm.querySelector('button[type="submit"]');
  button.disabled = true;
  showStatus(document.querySelector('#request-status'), 'Submitting your request…');
  try {
    const response = await fetch(`${ACCOUNT_SUPABASE_URL}/rest/v1/customer_requests`, {
      method: 'POST',
      headers: {
        ...apiHeaders(),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        user_id: customerSession.user.id,
        customer_phone: document.querySelector('#request-phone').value.trim() || null,
        service_type: document.querySelector('#request-service').value,
        subject: document.querySelector('#request-subject').value.trim(),
        details: document.querySelector('#request-details').value.trim()
      })
    });
    if (!response.ok) throw await getError(response);
    requestForm.reset();
    showStatus(document.querySelector('#request-status'), 'Request submitted.');
    await loadRequests();
  } catch (error) {
    showStatus(document.querySelector('#request-status'), error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#sign-out').addEventListener('click', () => {
  customerSession = null;
  sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
  setAuthenticatedView(false);
  requestList.replaceChildren();
  showStatus(document.querySelector('#login-status'), 'You have signed out.');
});

async function restoreCustomerSession() {
  const saved = sessionStorage.getItem(CUSTOMER_TOKEN_KEY);
  if (!saved) return;
  try {
    const session = JSON.parse(saved);
    const response = await fetch(`${ACCOUNT_SUPABASE_URL}/auth/v1/user`, {
      headers: apiHeaders(session.access_token)
    });
    if (!response.ok) throw await getError(response);
    const user = await response.json();
    if (user.app_metadata?.role !== 'customer') throw new Error('Customer access is no longer available.');
    await activateCustomer({ ...session, user });
  } catch (error) {
    customerSession = null;
    sessionStorage.removeItem(CUSTOMER_TOKEN_KEY);
    setAuthenticatedView(false);
    showStatus(document.querySelector('#login-status'), `Please sign in again: ${error.message}`, true);
  }
}

restoreCustomerSession();

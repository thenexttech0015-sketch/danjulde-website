const SUPABASE_URL = 'https://iorezlnnzfppdjbissgz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';
const TOKEN_KEY = 'danjulde_admin_access_token';

const loginPanel = document.querySelector('#login-panel');
const editorPanel = document.querySelector('#editor-panel');
const loginForm = document.querySelector('#login-form');
const listingForm = document.querySelector('#listing-form');
const listingSelect = document.querySelector('#listing-select');
const matchTitleInput = document.querySelector('#match-title');
const loginStatus = document.querySelector('#login-status');
const editorStatus = document.querySelector('#editor-status');
const roleManager = document.querySelector('#role-manager');
const roleForm = document.querySelector('#role-form');
const roleStatus = document.querySelector('#role-status');
let listingsByKey = new Map();
let accessToken = sessionStorage.getItem(TOKEN_KEY) || '';
let currentRole = '';

document.querySelector('.year').textContent = new Date().getFullYear();

function setStatus(element, message, isError = false) {
  element.textContent = message;
  element.dataset.error = String(isError);
}

function normalizedTitle(title) {
  return String(title || '').trim().toLocaleLowerCase();
}

function authHeaders(token = accessToken) {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json'
  };
}

async function responseError(response) {
  const body = await response.text();
  let message = body;
  try {
    const parsed = JSON.parse(body);
    message = parsed.msg || parsed.message || parsed.error_description || parsed.error || body;
  } catch {
    // Keep the response text when the server does not return JSON.
  }
  return new Error(message || `Supabase returned ${response.status}`);
}

async function verifyStaff(token) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: authHeaders(token)
  });
  if (!response.ok) throw await responseError(response);
  const user = await response.json();
  currentRole = user.app_metadata?.role || '';
  if (!['admin', 'secretary'].includes(currentRole)) {
    throw new Error('This account is not authorized to edit shared cards.');
  }
}

function showEditor() {
  loginPanel.classList.add('hidden');
  editorPanel.classList.remove('hidden');
}

function showLogin() {
  editorPanel.classList.add('hidden');
  loginPanel.classList.remove('hidden');
}

function setFormValues(listing, key = '') {
  const item = listing || {};
  matchTitleInput.value = item.match_title || key || item.title || '';
  matchTitleInput.readOnly = Boolean(listing);
  document.querySelector('#listing-title').value = item.title || key || '';
  document.querySelector('#listing-category').value = item.category || 'real-estate';
  document.querySelector('#listing-description').value = item.description || '';
  document.querySelector('#listing-location').value = item.location || '';
  document.querySelector('#listing-price').value = item.price || '';
  document.querySelector('#listing-image').value = item.image_url || '';
  document.querySelector('#listing-security').value = item.security_rating || '';
}

function renderListingOptions() {
  listingSelect.replaceChildren();
  const addOption = document.createElement('option');
  addOption.value = '__new__';
  addOption.textContent = 'Create a shared card record…';
  listingSelect.append(addOption);

  for (const [key, listing] of listingsByKey) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = `${listing.match_title || key} — ${listing.title}`;
    listingSelect.append(option);
  }
  listingSelect.value = '__new__';
  setFormValues();
}

async function loadListings() {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/listings?select=*&order=title.asc`, {
    headers: authHeaders()
  });
  if (!response.ok) throw await responseError(response);
  const rows = await response.json();
  listingsByKey = new Map();
  for (const row of rows) {
    const key = normalizedTitle(row.match_title || row.title);
    if (key && !listingsByKey.has(key)) listingsByKey.set(key, row);
  }
  renderListingOptions();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setStatus(loginStatus, 'Signing in…');
  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: document.querySelector('#admin-email').value.trim(),
        password: document.querySelector('#admin-password').value
      })
    });
    if (!response.ok) throw await responseError(response);
    const session = await response.json();
    await verifyStaff(session.access_token);
    accessToken = session.access_token;
    sessionStorage.setItem(TOKEN_KEY, accessToken);
    showEditor();
    roleManager.classList.toggle('hidden', currentRole !== 'admin');
    await loadListings();
    setStatus(editorStatus, `Signed in as ${currentRole}. Select a shared title or create a card record.`);
    setStatus(loginStatus, '');
  } catch (error) {
    if (editorPanel.classList.contains('hidden')) {
      accessToken = '';
      sessionStorage.removeItem(TOKEN_KEY);
      setStatus(loginStatus, error.message, true);
    } else {
      setStatus(editorStatus, error.message, true);
    }
  } finally {
    button.disabled = false;
  }
});

listingSelect.addEventListener('change', () => {
  if (listingSelect.value === '__new__') {
    setFormValues();
    return;
  }
  const listing = listingsByKey.get(listingSelect.value);
  setFormValues(listing, listingSelect.value);
});

listingForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = listingForm.querySelector('button[type="submit"]');
  const matchTitle = matchTitleInput.value.trim();
  if (!matchTitle) {
    setStatus(editorStatus, 'Enter the matching title used by the existing page cards.', true);
    return;
  }
  button.disabled = true;
  setStatus(editorStatus, 'Saving shared card…');
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/save_listing_by_title`, {
      method: 'POST',
      headers: {
        ...authHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_match_title: matchTitle,
        p_title: document.querySelector('#listing-title').value.trim(),
        p_category: document.querySelector('#listing-category').value,
        p_description: document.querySelector('#listing-description').value.trim(),
        p_location: document.querySelector('#listing-location').value.trim(),
        p_price: document.querySelector('#listing-price').value.trim(),
        p_image_url: document.querySelector('#listing-image').value.trim(),
        p_security_rating: document.querySelector('#listing-security').value.trim()
      })
    });
    if (!response.ok) throw await responseError(response);
    await loadListings();
    const savedKey = normalizedTitle(matchTitle);
    if (listingsByKey.has(savedKey)) listingSelect.value = savedKey;
    setFormValues(listingsByKey.get(savedKey), savedKey);
    setStatus(editorStatus, 'Saved. Open pages will refresh matching cards within 30 seconds; newly opened pages load the latest details immediately.');
  } catch (error) {
    setStatus(editorStatus, error.message, true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#sign-out').addEventListener('click', () => {
  accessToken = '';
  currentRole = '';
  sessionStorage.removeItem(TOKEN_KEY);
  listingsByKey.clear();
  roleManager.classList.add('hidden');
  showLogin();
  setStatus(loginStatus, 'You have signed out.');
});

roleForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (currentRole !== 'admin') {
    setStatus(roleStatus, 'Only administrators can change account roles.', true);
    return;
  }
  const button = roleForm.querySelector('button[type="submit"]');
  button.disabled = true;
  setStatus(roleStatus, 'Updating role…');
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/set_user_role_by_email`, {
      method: 'POST',
      headers: {
        ...authHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        p_email: document.querySelector('#role-email').value.trim(),
        p_role: document.querySelector('#user-role').value
      })
    });
    if (!response.ok) throw await responseError(response);
    const updated = await response.json();
    if (!updated) {
      setStatus(roleStatus, 'No account was found with that email address.', true);
      return;
    }
    roleForm.reset();
    setStatus(roleStatus, 'Role updated. The user must sign in again to receive the new permissions.');
  } catch (error) {
    setStatus(roleStatus, error.message, true);
  } finally {
    button.disabled = false;
  }
});

async function restoreAdminSession() {
  if (!accessToken) return;
  try {
    await verifyStaff(accessToken);
    showEditor();
    roleManager.classList.toggle('hidden', currentRole !== 'admin');
    await loadListings();
    setStatus(editorStatus, `Signed in as ${currentRole}. Select a shared title or create a card record.`);
  } catch (error) {
    accessToken = '';
    currentRole = '';
    sessionStorage.removeItem(TOKEN_KEY);
    roleManager.classList.add('hidden');
    showLogin();
    setStatus(loginStatus, `Saved session could not be verified: ${error.message}`, true);
  }
}

restoreAdminSession();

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
const enquiriesBody = document.querySelector('#enquiries-body');
const enquiriesStatus = document.querySelector('#enquiries-status');
const overviewStatus = document.querySelector('#overview-status');
let listingsByKey = new Map();
let customerRequests = [];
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

function showDashboardView(viewName) {
  document.querySelectorAll('[data-dashboard-view]').forEach((button) => {
    if (button.dataset.dashboardView === viewName) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  });
  document.querySelectorAll('[data-dashboard-panel]').forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset.dashboardPanel !== viewName);
  });
}

function updateOverview() {
  const pendingCount = customerRequests.filter((request) =>
    ['submitted', 'in-progress'].includes(request.status)
  ).length;
  document.querySelector('#overview-listings').textContent = String(listingsByKey.size);
  document.querySelector('#overview-enquiries').textContent = String(customerRequests.length);
  document.querySelector('#overview-open').textContent = String(pendingCount);
}

function appendCell(row, value) {
  const cell = document.createElement('td');
  cell.textContent = value;
  row.append(cell);
  return cell;
}

function renderEnquiries() {
  enquiriesBody.replaceChildren();
  if (customerRequests.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.className = 'dashboard-empty';
    cell.colSpan = 6;
    cell.textContent = 'No customer enquiries have been submitted yet.';
    row.append(cell);
    enquiriesBody.append(row);
    return;
  }

  for (const request of customerRequests) {
    const row = document.createElement('tr');
    appendCell(row, request.subject);
    appendCell(row, request.service_type.replaceAll('-', ' '));
    const contactCell = document.createElement('td');
    const email = document.createElement('a');
    email.textContent = request.customer_email || 'Email unavailable';
    if (request.customer_email) email.href = `mailto:${request.customer_email}`;
    contactCell.append(email);
    if (request.customer_phone) {
      const phone = document.createElement('a');
      phone.href = `tel:${request.customer_phone}`;
      phone.textContent = request.customer_phone;
      phone.style.display = 'block';
      contactCell.append(phone);
    }
    row.append(contactCell);
    appendCell(row, request.details);
    appendCell(row, new Date(request.created_at).toLocaleString());
    const statusCell = document.createElement('td');
    const select = document.createElement('select');
    select.setAttribute('aria-label', `Status for ${request.subject}`);
    select.dataset.requestId = String(request.id);
    for (const [value, label] of [
      ['submitted', 'Submitted'],
      ['in-progress', 'In progress'],
      ['completed', 'Completed'],
      ['cancelled', 'Cancelled']
    ]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      option.selected = request.status === value;
      select.append(option);
    }
    statusCell.append(select);
    row.append(statusCell);
    enquiriesBody.append(row);
  }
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
  updateOverview();
}

async function loadEnquiries() {
  setStatus(enquiriesStatus, 'Loading customer enquiries…');
  const query = new URLSearchParams({
    select: 'id,user_id,customer_email,customer_phone,service_type,subject,details,status,created_at',
    order: 'created_at.desc'
  });
  const response = await fetch(`${SUPABASE_URL}/rest/v1/customer_requests?${query}`, {
    headers: authHeaders()
  });
  if (!response.ok) throw await responseError(response);
  customerRequests = await response.json();
  renderEnquiries();
  updateOverview();
  setStatus(enquiriesStatus, '');
}

async function loadDashboard() {
  const results = await Promise.allSettled([loadListings(), loadEnquiries()]);
  const errors = results
    .filter((result) => result.status === 'rejected')
    .map((result) => result.reason.message);
  if (errors.length) {
    setStatus(overviewStatus, `Some dashboard data could not be loaded: ${errors.join(' ')}`, true);
  } else {
    setStatus(overviewStatus, '');
  }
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
    document.querySelector('#staff-role').textContent = currentRole;
    document.querySelector('#staff-email').textContent = session.user.email || '';
    document.querySelector('#users-nav').classList.toggle('hidden', currentRole !== 'admin');
    roleManager.classList.toggle('hidden', currentRole !== 'admin');
    showDashboardView('overview');
    await loadDashboard();
    setStatus(editorStatus, `Signed in as ${currentRole}.`);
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

document.querySelectorAll('[data-dashboard-view]').forEach((button) => {
  button.addEventListener('click', () => showDashboardView(button.dataset.dashboardView));
});

enquiriesBody.addEventListener('change', async (event) => {
  const select = event.target.closest('select[data-request-id]');
  if (!select) return;
  const request = customerRequests.find((item) => String(item.id) === select.dataset.requestId);
  if (!request || request.status === select.value) return;
  const nextStatus = select.value;
  select.disabled = true;
  setStatus(enquiriesStatus, 'Updating enquiry status…');
  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/customer_requests?id=eq.${encodeURIComponent(select.dataset.requestId)}`,
      {
        method: 'PATCH',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ status: nextStatus })
      }
    );
    if (!response.ok) throw await responseError(response);
    request.status = nextStatus;
    updateOverview();
    setStatus(enquiriesStatus, 'Enquiry status updated.');
  } catch (error) {
    select.value = request.status;
    setStatus(enquiriesStatus, `Could not update enquiry: ${error.message}`, true);
  } finally {
    select.disabled = false;
  }
});

document.querySelector('#sign-out').addEventListener('click', () => {
  accessToken = '';
  currentRole = '';
  sessionStorage.removeItem(TOKEN_KEY);
  listingsByKey.clear();
  customerRequests = [];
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
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: authHeaders()
    });
    if (!response.ok) throw await responseError(response);
    const user = await response.json();
    document.querySelector('#staff-role').textContent = currentRole;
    document.querySelector('#staff-email').textContent = user.email || '';
    document.querySelector('#users-nav').classList.toggle('hidden', currentRole !== 'admin');
    roleManager.classList.toggle('hidden', currentRole !== 'admin');
    showDashboardView('overview');
    await loadDashboard();
    setStatus(editorStatus, `Signed in as ${currentRole}.`);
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

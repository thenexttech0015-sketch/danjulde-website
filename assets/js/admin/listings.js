(function () {
  const admin = window.DanjuldeAdmin;
  const form = document.querySelector('#listing-form');
  const select = document.querySelector('#listing-select');
  const matchTitle = document.querySelector('#match-title');
  const status = document.querySelector('#editor-status');
  const saveToast = document.querySelector('#listing-save-toast');
  const toastTitle = document.querySelector('#listing-save-toast-title');
  const toastMessage = saveToast.querySelector('p');
  let toastTimer;

  function showSaveToast(title, message) {
    window.clearTimeout(toastTimer);
    toastTitle.textContent = title;
    toastMessage.textContent = message;
    saveToast.classList.add('is-visible');
    saveToast.setAttribute('aria-hidden', 'false');
    toastTimer = window.setTimeout(hideSaveToast, 5000);
  }

  function hideSaveToast() {
    window.clearTimeout(toastTimer);
    saveToast.classList.remove('is-visible');
    saveToast.setAttribute('aria-hidden', 'true');
  }

  function setFormValues(listing, key = '') {
    const item = listing || {};
    matchTitle.value = item.match_title || key || item.title || '';
    matchTitle.readOnly = Boolean(listing);
    document.querySelector('#listing-title').value = item.title || key || '';
    document.querySelector('#listing-category').value = item.category || 'real-estate';
    document.querySelector('#listing-description').value = item.description || '';
    document.querySelector('#listing-location').value = item.location || '';
    document.querySelector('#listing-price').value = item.price || '';
    document.querySelector('#listing-image').value = '';
    document.querySelector('#listing-video').value = item.video_url || '';
    document.querySelector('#listing-security').value = item.security_rating || '';
  }

  async function uploadImage(file) {
    if (!file) {
      const current = admin.listingsByKey.get(select.value);
      return current ? current.image_url || '' : '';
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      throw new Error('Choose a JPG, PNG, WebP, or GIF image.');
    }
    if (file.size > 5 * 1024 * 1024) throw new Error('The image must be 5 MB or smaller.');
    const user = await window.DanjuldeSupabase.getUser(admin.accessToken);
    const extension = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'image';
    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
    const response = await fetch(`${window.DanjuldeSupabase.url}/storage/v1/object/listing-images/${path}`, {
      method: 'POST',
      headers: window.DanjuldeSupabase.headers(admin.accessToken, {
        'Content-Type': file.type,
        'x-upsert': 'false'
      }),
      body: file
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    return `${window.DanjuldeSupabase.url}/storage/v1/object/public/listing-images/${path}`;
  }

  function renderOptions() {
    select.replaceChildren();
    const addOption = document.createElement('option');
    addOption.value = '__new__';
    addOption.textContent = 'Create a shared card record…';
    select.append(addOption);

    for (const [key, listing] of admin.listingsByKey) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = `${listing.match_title || key} — ${listing.title}`;
      select.append(option);
    }
    select.value = '__new__';
    setFormValues();
  }

  async function load() {
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/listings?select=*&order=title.asc`, {
      headers: admin.authHeaders()
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    const rows = await response.json();
    admin.listingsByKey = new Map();
    for (const row of rows) {
      const key = admin.normalizedTitle(row.match_title || row.title);
      if (key && !admin.listingsByKey.has(key)) admin.listingsByKey.set(key, row);
    }
    renderOptions();
    admin.updateOverview();
  }

  select.addEventListener('change', () => {
    if (select.value === '__new__') {
      setFormValues();
      return;
    }
    setFormValues(admin.listingsByKey.get(select.value), select.value);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const key = matchTitle.value.trim() || document.querySelector('#listing-title').value.trim();
    if (!key) {
      admin.setStatus(status, 'Enter a displayed card title.', true);
      return;
    }
    button.disabled = true;
    admin.setStatus(status, 'Saving shared card…');
    try {
      const imageUrl = await uploadImage(document.querySelector('#listing-image').files[0]);
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/rpc/save_listing_by_title`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({
          p_match_title: key,
          p_title: document.querySelector('#listing-title').value.trim(),
          p_category: document.querySelector('#listing-category').value,
          p_description: document.querySelector('#listing-description').value.trim(),
          p_location: document.querySelector('#listing-location').value.trim(),
          p_price: document.querySelector('#listing-price').value.trim(),
          p_image_url: imageUrl,
          p_security_rating: document.querySelector('#listing-security').value.trim(),
          p_video_url: document.querySelector('#listing-video').value.trim()
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      await load();
      const savedKey = admin.normalizedTitle(key);
      if (admin.listingsByKey.has(savedKey)) select.value = savedKey;
      setFormValues(admin.listingsByKey.get(savedKey), savedKey);
      admin.setStatus(status, 'Saved. Open pages refresh matching cards within 30 seconds; newly opened pages load the latest details immediately.');
      showSaveToast('Card saved', `"${document.querySelector('#listing-title').value.trim() || key}" matching cards have been updated successfully.`);
    } catch (error) {
      admin.setStatus(status, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  saveToast.querySelector('.listing-save-toast-close').addEventListener('click', hideSaveToast);
  window.DanjuldeAdminListings = { load, showSaveToast };
})();

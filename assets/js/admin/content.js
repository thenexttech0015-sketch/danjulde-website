(function () {
  const admin = window.DanjuldeAdmin;
  const postsBody = document.querySelector('#blog-body-list');
  const postForm = document.querySelector('#blog-form');
  const settingsForm = document.querySelector('#site-settings-form');
  const postStatus = document.querySelector('#blog-status-message');
  const settingsStatus = document.querySelector('#settings-status');
  const settingsKeys = ['company_name', 'contact_phone', 'whatsapp_number', 'office_address'];

  function setStatus(element, message, isError = false) {
    admin.setStatus(element, message, isError);
  }

  function resetPostForm() {
    postForm.reset();
    document.querySelector('#blog-id').value = '';
    document.querySelector('#blog-cancel').classList.add('hidden');
  }

  async function loadPosts() {
    const query = new URLSearchParams({
      select: 'id,title,status,updated_at',
      order: 'updated_at.desc'
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/blog_posts?${query}`, {
      headers: admin.authHeaders()
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    const posts = await response.json();
    postsBody.replaceChildren();
    if (!posts.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.colSpan = 4;
      cell.textContent = 'No blog posts yet.';
      row.append(cell);
      postsBody.append(row);
      return;
    }
    for (const post of posts) {
      const row = document.createElement('tr');
      const title = document.createElement('td');
      title.textContent = post.title;
      const status = document.createElement('td');
      status.textContent = post.status;
      const updated = document.createElement('td');
      updated.textContent = new Date(post.updated_at).toLocaleString();
      const actions = document.createElement('td');
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'button button-outline proposal-action';
      edit.textContent = 'Edit';
      edit.addEventListener('click', () => editPost(post.id));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'button button-outline proposal-action';
      remove.textContent = 'Delete';
      remove.addEventListener('click', () => deletePost(post, remove));
      actions.append(edit, remove);
      row.append(title, status, updated, actions);
      postsBody.append(row);
    }
  }

  async function editPost(id) {
    setStatus(postStatus, 'Loading post…');
    try {
      const query = new URLSearchParams({ select: 'id,title,body,status', id: `eq.${id}` });
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/blog_posts?${query}`, {
        headers: admin.authHeaders()
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const [post] = await response.json();
      if (!post) throw new Error('Blog post could not be found.');
      document.querySelector('#blog-id').value = String(post.id);
      document.querySelector('#blog-title').value = post.title;
      document.querySelector('#blog-body').value = post.body;
      document.querySelector('#blog-status').value = post.status;
      document.querySelector('#blog-cancel').classList.remove('hidden');
      setStatus(postStatus, '');
      postForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      setStatus(postStatus, error.message, true);
    }
  }

  async function deletePost(post, button) {
    if (!window.confirm(`Permanently delete "${post.title}"?`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/blog_posts?id=eq.${post.id}`, {
        method: 'DELETE',
        headers: admin.authHeaders()
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      await loadPosts();
      setStatus(postStatus, 'Blog post deleted.');
    } catch (error) {
      setStatus(postStatus, error.message, true);
      button.disabled = false;
    }
  }

  async function loadSettings() {
    const query = new URLSearchParams({
      select: 'setting_key,setting_value',
      setting_key: `in.(${settingsKeys.join(',')})`
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/site_settings?${query}`, {
      headers: admin.authHeaders()
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    const values = Object.fromEntries((await response.json()).map((item) => [item.setting_key, item.setting_value]));
    document.querySelector('#setting-company-name').value = values.company_name || 'Danjulde Nig. Ltd';
    document.querySelector('#setting-contact-phone').value = values.contact_phone || '';
    document.querySelector('#setting-whatsapp').value = values.whatsapp_number || '';
    document.querySelector('#setting-address').value = values.office_address || '';
  }

  postForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = document.querySelector('#blog-id').value;
    const button = postForm.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus(postStatus, 'Saving blog post…');
    try {
      const values = {
        title: document.querySelector('#blog-title').value.trim(),
        body: document.querySelector('#blog-body').value.trim(),
        status: document.querySelector('#blog-status').value,
        updated_at: new Date().toISOString()
      };
      const response = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/blog_posts${id ? `?id=eq.${encodeURIComponent(id)}` : ''}`,
        {
          method: id ? 'PATCH' : 'POST',
          headers: window.DanjuldeSupabase.headers(admin.accessToken, {
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify(id ? values : { ...values, author_id: (await window.DanjuldeSupabase.getUser(admin.accessToken)).id })
        }
      );
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      resetPostForm();
      await loadPosts();
      setStatus(postStatus, 'Blog post saved.');
    } catch (error) {
      setStatus(postStatus, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = settingsForm.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus(settingsStatus, 'Saving site settings…');
    try {
      const values = {
        company_name: document.querySelector('#setting-company-name').value.trim(),
        contact_phone: document.querySelector('#setting-contact-phone').value.trim(),
        whatsapp_number: document.querySelector('#setting-whatsapp').value.replace(/\D/g, ''),
        office_address: document.querySelector('#setting-address').value.trim()
      };
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/site_settings?on_conflict=setting_key`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        }),
        body: JSON.stringify(Object.entries(values).map(([setting_key, setting_value]) => ({ setting_key, setting_value })))
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      setStatus(settingsStatus, 'Site settings saved. Public pages use the latest values when refreshed.');
    } catch (error) {
      setStatus(settingsStatus, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector('#blog-cancel').addEventListener('click', resetPostForm);

  async function load() {
    await Promise.all([loadPosts(), loadSettings()]);
  }
  window.DanjuldeAdminContent = { load };
})();

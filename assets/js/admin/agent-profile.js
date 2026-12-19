(function () {
  const tokenKey = 'danjulde_admin_access_token';
  const token = sessionStorage.getItem(tokenKey) || '';
  const form = document.querySelector('#agent-profile-form');
  const status = document.querySelector('#agent-profile-status');
  let agentUser = null;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  async function initialize() {
    if (!token) {
      window.location.replace('staff-login.html');
      return;
    }

    try {
      agentUser = await window.DanjuldeSupabase.getUser(token);
      if (agentUser.app_metadata?.role !== 'agent') {
        window.location.replace(agentUser.app_metadata?.role === 'admin' || agentUser.app_metadata?.role === 'secretary'
          ? 'admin.html'
          : 'staff-login.html');
        return;
      }

      document.querySelector('#agent-profile-email').textContent = agentUser.email || '';
      document.querySelector('#agent-profile-name').value = agentUser.user_metadata?.full_name || '';
      document.querySelector('#agent-profile-phone').value = agentUser.user_metadata?.phone || '';
    } catch (error) {
      sessionStorage.removeItem(tokenKey);
      sessionStorage.setItem('danjulde_staff_login_notice', `Please sign in again: ${error.message}`);
      window.location.replace('staff-login.html');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!agentUser) {
      setStatus('Please sign in again before saving your profile.', true);
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus('Saving profile…');
    try {
      const payload = {
        data: {
          ...agentUser.user_metadata,
          full_name: document.querySelector('#agent-profile-name').value.trim(),
          phone: document.querySelector('#agent-profile-phone').value.trim()
        }
      };
      const password = document.querySelector('#agent-profile-password').value;
      if (password) payload.password = password;

      const response = await fetch(`${window.DanjuldeSupabase.url}/auth/v1/user`, {
        method: 'PUT',
        headers: window.DanjuldeSupabase.headers(token, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      agentUser = await response.json();
      document.querySelector('#agent-profile-password').value = '';
      setStatus('Profile saved.');
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector('#agent-profile-sign-out').addEventListener('click', () => {
    sessionStorage.removeItem(tokenKey);
    window.location.assign('staff-login.html');
  });

  initialize();
})();

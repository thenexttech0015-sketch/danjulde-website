(function () {
  const tokenKey = 'danjulde_admin_access_token';
  const token = new URLSearchParams(window.location.hash.slice(1)).get('access_token');
  const form = document.querySelector('#invite-password-form');
  const status = document.querySelector('#invite-status');
  let invitedUser = null;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.error = String(isError);
  }

  async function initialize() {
    const inviteType = new URLSearchParams(window.location.hash.slice(1)).get('type');
    if (!token || inviteType !== 'invite') {
      form.classList.add('hidden');
      setStatus('This invitation link is missing or has expired. Ask an administrator to send a new invitation.', true);
      return;
    }

    try {
      invitedUser = await window.DanjuldeSupabase.getUser(token);
      if (invitedUser.app_metadata?.role !== 'agent') {
        throw new Error('This invitation does not have Agent access. Contact an administrator.');
      }
      document.querySelector('#invite-email').textContent = invitedUser.email || '';
    } catch (error) {
      form.classList.add('hidden');
      setStatus(error.message, true);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!invitedUser || !token) {
      setStatus('This invitation link is no longer valid. Ask an administrator to send a new invitation.', true);
      return;
    }
    const password = document.querySelector('#invite-password').value;
    if (password !== document.querySelector('#invite-password-confirm').value) {
      setStatus('The passwords do not match.', true);
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus('Setting your password…');
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/auth/v1/user`, {
        method: 'PUT',
        headers: window.DanjuldeSupabase.headers(token, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({ password })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      sessionStorage.setItem(tokenKey, token);
      window.location.replace('agent.html');
    } catch (error) {
      setStatus(error.message, true);
      button.disabled = false;
    }
  });

  initialize();
})();

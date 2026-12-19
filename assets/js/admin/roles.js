(function () {
  const admin = window.DanjuldeAdmin;
  const roleManager = document.querySelector('#role-manager');
  const form = document.querySelector('#role-form');
  const status = document.querySelector('#role-status');
  const roleNavigation = document.querySelector('#users-nav');
  const proposalsNavigation = document.querySelector('#proposals-nav');
  const contentNavigation = document.querySelector('#content-nav');
  const agentsBody = document.querySelector('#agent-accounts-body');
  const agentsStatus = document.querySelector('#agent-accounts-status');
  const inviteForm = document.querySelector('#agent-invite-form');
  const inviteStatus = document.querySelector('#agent-invite-status');

  function setVisible(isAdmin) {
    roleNavigation.classList.toggle('hidden', !isAdmin);
    roleManager.classList.toggle('hidden', !isAdmin);
    proposalsNavigation.classList.toggle('hidden', !isAdmin);
    contentNavigation.classList.toggle('hidden', !isAdmin);
    document.querySelector('[data-dashboard-panel="content"]').classList.toggle('hidden', !isAdmin);
    if (isAdmin) loadAgents();
  }

  async function loadAgents() {
    try {
      const query = new URLSearchParams({
        select: 'email,is_active',
        role: 'in.(agent,inactive)',
        order: 'email.asc'
      });
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/agent_accounts?${query}`, {
        headers: admin.authHeaders()
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const agents = await response.json();
      agentsBody.replaceChildren();
      if (!agents.length) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.className = 'dashboard-empty';
        cell.textContent = 'No Agent accounts found.';
        row.append(cell);
        agentsBody.append(row);
      }
      for (const agentAccount of agents) {
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.className = 'dashboard-inventory-cell';
        const item = document.createElement('details');
        item.className = 'dashboard-inventory-item';
        const summary = document.createElement('summary');
        const summaryInfo = document.createElement('span');
        summaryInfo.className = 'dashboard-inventory-summary-info';
        const email = document.createElement('strong');
        email.textContent = agentAccount.email || 'Email unavailable';
        const subtitle = document.createElement('span');
        subtitle.className = 'dashboard-inventory-subtitle';
        subtitle.textContent = 'Agent account';
        summaryInfo.append(email, subtitle);
        const access = document.createElement('span');
        access.className = `listing-status-badge listing-status-status listing-value-${agentAccount.is_active ? 'published' : 'unpublished'}`;
        access.textContent = agentAccount.is_active ? 'Active' : 'Deactivated';
        const badges = document.createElement('span');
        badges.className = 'dashboard-inventory-summary-badges';
        badges.append(access);
        summary.append(summaryInfo, badges);
        const content = document.createElement('div');
        content.className = 'dashboard-inventory-content';
        const accessDescription = document.createElement('div');
        accessDescription.className = 'dashboard-inventory-detail';
        const accessLabel = document.createElement('strong');
        accessLabel.textContent = 'Account access';
        const accessValue = document.createElement('span');
        accessValue.textContent = agentAccount.is_active
          ? 'This Agent can access the Agent workspace.'
          : 'This Agent is currently blocked from the Agent workspace.';
        accessDescription.append(accessLabel, accessValue);
        const actionCell = document.createElement('div');
        actionCell.className = 'dashboard-inventory-review-actions';
        const action = document.createElement('button');
        action.type = 'button';
        action.className = 'button button-outline';
        action.textContent = agentAccount.is_active ? 'Deactivate' : 'Reactivate';
        action.addEventListener('click', () => {
          document.querySelector('#role-email').value = agentAccount.email || '';
          document.querySelector('#user-role').value = agentAccount.is_active ? 'inactive' : 'agent';
          form.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        actionCell.append(action);
        content.append(accessDescription, actionCell);
        item.append(summary, content);
        cell.append(item);
        row.append(cell);
        agentsBody.append(row);
      }
      admin.setStatus(agentsStatus, '');
    } catch (error) {
      admin.setStatus(agentsStatus, error.message, true);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (admin.role !== 'admin') {
      admin.setStatus(status, 'Only administrators can change account roles.', true);
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    admin.setStatus(status, 'Updating role…');
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/rpc/set_user_role_by_email`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({
          p_email: document.querySelector('#role-email').value.trim(),
          p_role: document.querySelector('#user-role').value
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const updated = await response.json();
      if (!updated) {
        admin.setStatus(status, 'No account was found with that email address.', true);
        return;
      }
      form.reset();
      admin.setStatus(status, 'Role updated. The user must sign in again to receive the new permissions.');
      await loadAgents();
    } catch (error) {
      admin.setStatus(status, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  inviteForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (admin.role !== 'admin') {
      admin.setStatus(inviteStatus, 'Only administrators can invite Agents.', true);
      return;
    }
    const button = inviteForm.querySelector('button[type="submit"]');
    button.disabled = true;
    admin.setStatus(inviteStatus, 'Sending Agent invitation…');
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/functions/v1/admin-invite-agent`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({ email: document.querySelector('#agent-invite-email').value.trim() })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const result = await response.json();
      inviteForm.reset();
      admin.setStatus(inviteStatus, result.message || 'Agent invitation sent.');
      await loadAgents();
    } catch (error) {
      admin.setStatus(inviteStatus, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  window.DanjuldeAdminRoles = { setVisible };
})();

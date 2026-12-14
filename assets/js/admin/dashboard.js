(function () {
  const admin = window.DanjuldeAdmin;
  const tokenKey = admin.tokenKey;
  const editorPanel = document.querySelector('#editor-panel');
  const editorStatus = document.querySelector('#editor-status');
  const noticeKey = 'danjulde_staff_login_notice';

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

  async function loadDashboard() {
    const loaders = [
      window.DanjuldeAdminListings.load(),
      window.DanjuldeAdminEnquiries.load(),
      window.DanjuldeAdminProposals.load()
    ];
    if (admin.role === 'admin') loaders.push(window.DanjuldeAdminContent.load());
    const results = await Promise.allSettled(loaders);
    const errors = results
      .filter((result) => result.status === 'rejected')
      .map((result) => result.reason.message);
    if (errors.length) {
      admin.setStatus(
        document.querySelector('#overview-status'),
        `Some dashboard data could not be loaded: ${errors.join(' ')}`,
        true
      );
    } else {
      admin.setStatus(document.querySelector('#overview-status'), '');
    }
  }

  async function restoreSession() {
    if (!admin.accessToken) {
      window.location.replace('staff-login.html');
      return;
    }
    try {
      const user = await window.DanjuldeSupabase.getUser(admin.accessToken);
      admin.role = user.app_metadata?.role || '';
      if (admin.role === 'agent') {
        window.location.replace('agent.html');
        return;
      }
      if (!['admin', 'secretary'].includes(admin.role)) {
        throw new Error('This account is not authorized to edit shared cards.');
      }
      editorPanel.classList.remove('hidden');
      document.querySelector('#staff-role').textContent = admin.role;
      document.querySelector('#staff-email').textContent = user.email || '';
      window.DanjuldeAdminRoles.setVisible(admin.role === 'admin');
      showDashboardView('overview');
      await loadDashboard();
      admin.setStatus(editorStatus, `Signed in as ${admin.role}.`);
    } catch (error) {
      admin.accessToken = '';
      admin.role = '';
      sessionStorage.removeItem(tokenKey);
      sessionStorage.setItem(noticeKey, `Please sign in again: ${error.message}`);
      window.location.replace('staff-login.html');
    }
  }

  document.querySelectorAll('[data-dashboard-view]').forEach((button) => {
    button.addEventListener('click', () => showDashboardView(button.dataset.dashboardView));
  });

  document.querySelector('#sign-out').addEventListener('click', () => {
    admin.accessToken = '';
    admin.role = '';
    admin.listingsByKey.clear();
    admin.customerRequests = [];
    sessionStorage.removeItem(tokenKey);
    window.location.assign('staff-login.html');
  });

  restoreSession();
})();

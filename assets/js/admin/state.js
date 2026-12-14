(function () {
  const tokenKey = 'danjulde_admin_access_token';
  const state = {
    tokenKey,
    accessToken: sessionStorage.getItem(tokenKey) || '',
    role: '',
    listingsByKey: new Map(),
    customerRequests: [],
    authHeaders() {
      return window.DanjuldeSupabase.headers(this.accessToken);
    },
    setStatus(element, message, isError = false) {
      element.textContent = message;
      element.dataset.error = String(isError);
    },
    normalizedTitle(title) {
      return String(title || '').trim().toLocaleLowerCase();
    },
    updateOverview() {
      const pendingCount = this.customerRequests.filter((request) =>
        ['submitted', 'in-progress'].includes(request.status)
      ).length;
      document.querySelector('#overview-listings').textContent = String(this.listingsByKey.size);
      document.querySelector('#overview-enquiries').textContent = String(this.customerRequests.length);
      document.querySelector('#overview-open').textContent = String(pendingCount);
    }
  };
  window.DanjuldeAdmin = state;
})();

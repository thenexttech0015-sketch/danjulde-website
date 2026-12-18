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
      const listingCount = this.listingsByKey.size;
      const publishedCount = [...this.listingsByKey.values()].filter((listing) => listing.status === 'published').length;
      const requestCount = this.customerRequests.length;
      const resolvedCount = requestCount - pendingCount;
      const setProgress = (id, value, max, labelId, labelText) => {
        const progress = document.querySelector(`#${id}`);
        progress.max = max || 1;
        progress.value = value;
        document.querySelector(`#${labelId}`).textContent = labelText;
      };
      document.querySelector('#overview-listings').textContent = String(publishedCount);
      document.querySelector('#overview-enquiries').textContent = String(requestCount);
      document.querySelector('#overview-open').textContent = String(pendingCount);
      setProgress(
        'overview-listings-bar',
        publishedCount,
        listingCount,
        'overview-listings-label',
        listingCount ? `${publishedCount} of ${listingCount} listings published` : 'No listings yet'
      );
      setProgress(
        'overview-enquiries-bar',
        resolvedCount,
        requestCount,
        'overview-enquiries-label',
        requestCount ? `${resolvedCount} resolved - ${pendingCount} still open` : 'No enquiries yet'
      );
      setProgress(
        'overview-open-bar',
        pendingCount,
        requestCount,
        'overview-open-label',
        requestCount ? `${pendingCount} of ${requestCount} requests still open` : 'No open enquiries'
      );
    }
  };
  window.DanjuldeAdmin = state;
})();

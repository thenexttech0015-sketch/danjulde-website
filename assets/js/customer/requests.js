(function () {
  const form = document.querySelector('#request-form');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const customer = window.DanjuldeCustomer;
    const session = customer.getSession();
    const status = document.querySelector('#request-status');
    if (!session) {
      customer.setStatus(status, 'Sign in again before submitting a request.', true);
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    customer.setStatus(status, 'Submitting your request…');
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/customer_requests`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(session.access_token, {
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        }),
        body: JSON.stringify({
          user_id: session.user.id,
          listing_id: document.querySelector('#request-listing').value || null,
          customer_phone: document.querySelector('#request-phone').value.trim() || null,
          service_type: document.querySelector('#request-service').value,
          subject: document.querySelector('#request-subject').value.trim(),
          details: document.querySelector('#request-details').value.trim()
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      form.reset();
      customer.setStatus(status, 'Request submitted.');
      await customer.refreshRequests();
    } catch (error) {
      customer.setStatus(status, error.message, true);
    } finally {
      button.disabled = false;
    }
  });
})();

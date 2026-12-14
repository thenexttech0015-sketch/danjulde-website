(function () {
  const admin = window.DanjuldeAdmin;
  const body = document.querySelector('#enquiries-body');
  const status = document.querySelector('#enquiries-status');

  function appendCell(row, value) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.append(cell);
    return cell;
  }

  function render() {
    body.replaceChildren();
    if (admin.customerRequests.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.colSpan = 6;
      cell.textContent = 'No customer enquiries have been submitted yet.';
      row.append(cell);
      body.append(row);
      return;
    }

    for (const request of admin.customerRequests) {
      const row = document.createElement('tr');
      appendCell(row, request.listings?.title || request.subject);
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
      body.append(row);
    }
  }

  async function load() {
    admin.setStatus(status, 'Loading customer enquiries…');
    const query = new URLSearchParams({
      select: 'id,user_id,listing_id,customer_email,customer_phone,service_type,subject,details,status,created_at,listings(title)',
      order: 'created_at.desc'
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/customer_requests?${query}`, {
      headers: admin.authHeaders()
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    admin.customerRequests = await response.json();
    render();
    admin.updateOverview();
    admin.setStatus(status, '');
  }

  body.addEventListener('change', async (event) => {
    const select = event.target.closest('select[data-request-id]');
    if (!select) return;
    const request = admin.customerRequests.find((item) => String(item.id) === select.dataset.requestId);
    if (!request || request.status === select.value) return;

    const nextStatus = select.value;
    select.disabled = true;
    admin.setStatus(status, 'Updating enquiry status…');
    try {
      const response = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/customer_requests?id=eq.${encodeURIComponent(select.dataset.requestId)}`,
        {
          method: 'PATCH',
          headers: window.DanjuldeSupabase.headers(admin.accessToken, {
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          }),
          body: JSON.stringify({ status: nextStatus })
        }
      );
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      request.status = nextStatus;
      admin.updateOverview();
      admin.setStatus(status, 'Enquiry status updated.');
    } catch (error) {
      select.value = request.status;
      admin.setStatus(status, `Could not update enquiry: ${error.message}`, true);
    } finally {
      select.disabled = false;
    }
  });

  window.DanjuldeAdminEnquiries = { load };
})();

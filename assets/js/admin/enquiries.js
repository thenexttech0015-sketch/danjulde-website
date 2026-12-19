(function () {
  const admin = window.DanjuldeAdmin;
  const body = document.querySelector('#enquiries-body');
  const status = document.querySelector('#enquiries-status');
  const statusDialog = document.querySelector('#enquiry-status-dialog');
  const confirmationMessage = document.querySelector('#enquiry-status-confirmation');
  const cancelStatusChange = document.querySelector('#enquiry-status-cancel');
  const confirmStatusChange = document.querySelector('#enquiry-status-confirm');
  const agentCommentsByRequest = new Map();
  let pendingStatusChange = null;

  function displayStatus(value) {
    return value.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function discardStatusChange() {
    if (pendingStatusChange) pendingStatusChange.select.value = pendingStatusChange.request.status;
    pendingStatusChange = null;
    if (statusDialog.open) statusDialog.close();
  }

  function render() {
    body.replaceChildren();
    if (admin.customerRequests.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.textContent = 'No customer enquiries have been submitted yet.';
      row.append(cell);
      body.append(row);
      return;
    }

    for (const request of admin.customerRequests) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-inventory-cell';
      const item = document.createElement('details');
      item.className = 'dashboard-inventory-item';
      const summary = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'dashboard-inventory-summary-info';
      const title = document.createElement('strong');
      title.textContent = request.listings?.title || request.subject;
      const service = document.createElement('span');
      service.className = 'dashboard-inventory-subtitle';
      service.textContent = request.service_type.replaceAll('-', ' ');
      summaryInfo.append(title, service);
      const statusBadge = document.createElement('span');
      statusBadge.className = `listing-status-badge listing-status-status listing-value-${request.status.replaceAll('_', '-')}`;
      statusBadge.textContent = displayStatus(request.status);
      const summaryBadges = document.createElement('span');
      summaryBadges.className = 'dashboard-inventory-summary-badges';
      summaryBadges.append(statusBadge);
      summary.append(summaryInfo, summaryBadges);

      const content = document.createElement('div');
      content.className = 'dashboard-inventory-content';
      const contactCell = document.createElement('div');
      contactCell.className = 'dashboard-inventory-detail';
      const contactLabel = document.createElement('strong');
      contactLabel.textContent = 'Customer contact';
      contactCell.append(contactLabel);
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
      const requestDetails = document.createElement('div');
      requestDetails.className = 'dashboard-inventory-detail dashboard-inventory-request-text';
      const requestLabel = document.createElement('strong');
      requestLabel.textContent = 'Request details';
      const requestText = document.createElement('p');
      requestText.textContent = request.details || 'No additional details were provided.';
      requestDetails.append(requestLabel, requestText);
      const received = document.createElement('div');
      received.className = 'dashboard-inventory-detail';
      const receivedLabel = document.createElement('strong');
      receivedLabel.textContent = 'Received';
      const receivedDate = document.createElement('span');
      receivedDate.textContent = new Date(request.created_at).toLocaleString();
      received.append(receivedLabel, receivedDate);
      const comments = document.createElement('div');
      comments.className = 'dashboard-inventory-detail dashboard-inventory-request-text admin-agent-comments';
      const commentsLabel = document.createElement('strong');
      commentsLabel.textContent = 'Agent internal comments';
      comments.append(commentsLabel);
      const requestComments = agentCommentsByRequest.get(request.id) || [];
      if (requestComments.length) {
        for (const comment of requestComments) {
          const note = document.createElement('p');
          note.className = 'admin-agent-comment';
          const text = document.createElement('span');
          text.textContent = comment.comment;
          const date = document.createElement('small');
          date.textContent = new Date(comment.created_at).toLocaleString();
          note.append(text, date);
          comments.append(note);
        }
      } else {
        const emptyComments = document.createElement('p');
        emptyComments.textContent = 'No internal comments.';
        comments.append(emptyComments);
      }
      const statusControl = document.createElement('label');
      statusControl.className = 'dashboard-inventory-detail dashboard-inventory-status-control';
      const statusLabel = document.createElement('strong');
      statusLabel.textContent = 'Update status';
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
        select.append(option);
      }
      select.value = request.status;
      statusControl.append(statusLabel, select);
      content.append(contactCell, requestDetails, received, statusControl, comments);
      item.append(summary, content);
      cell.append(item);
      row.append(cell);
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
    agentCommentsByRequest.clear();
    if (admin.customerRequests.length) {
      const commentsQuery = new URLSearchParams({
        select: 'id,request_id,comment,created_at',
        request_id: `in.(${admin.customerRequests.map((request) => request.id).join(',')})`,
        order: 'created_at.asc'
      });
      const commentsResponse = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/agent_inquiry_comments?${commentsQuery}`,
        { headers: admin.authHeaders() }
      );
      if (!commentsResponse.ok) {
        const error = await window.DanjuldeSupabase.errorFrom(commentsResponse);
        render();
        admin.updateOverview();
        admin.setStatus(status, `Enquiries loaded, but Agent comments are unavailable: ${error.message}`, true);
        return;
      }
      const comments = await commentsResponse.json();
      for (const comment of comments) {
        if (!agentCommentsByRequest.has(comment.request_id)) agentCommentsByRequest.set(comment.request_id, []);
        agentCommentsByRequest.get(comment.request_id).push(comment);
      }
    }
    render();
    admin.updateOverview();
    admin.setStatus(status, '');
  }

  body.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-request-id]');
    if (!select) return;
    const request = admin.customerRequests.find((item) => String(item.id) === select.dataset.requestId);
    if (!request || request.status === select.value) return;

    pendingStatusChange = { request, select, nextStatus: select.value };
    confirmationMessage.textContent = `Change "${request.listings?.title || request.subject}" from ${displayStatus(request.status)} to ${displayStatus(select.value)}?`;
    statusDialog.showModal();
  });

  cancelStatusChange.addEventListener('click', discardStatusChange);
  statusDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    discardStatusChange();
  });
  confirmStatusChange.addEventListener('click', async () => {
    if (!pendingStatusChange) return;
    const change = pendingStatusChange;
    pendingStatusChange = null;
    statusDialog.close();
    change.select.disabled = true;
    confirmStatusChange.disabled = true;
    admin.setStatus(status, 'Updating enquiry status…');
    try {
      const response = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/customer_requests?id=eq.${encodeURIComponent(change.request.id)}`,
        {
          method: 'PATCH',
          headers: window.DanjuldeSupabase.headers(admin.accessToken, {
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          }),
          body: JSON.stringify({ status: change.nextStatus })
        }
      );
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      change.request.status = change.nextStatus;
      const badge = change.select.closest('.dashboard-inventory-item')
        .querySelector('.listing-status-badge');
      badge.className = `listing-status-badge listing-status-status listing-value-${change.nextStatus.replaceAll('_', '-')}`;
      badge.textContent = displayStatus(change.nextStatus);
      admin.updateOverview();
      admin.setStatus(status, 'Enquiry status changed successfully.');
      window.DanjuldeAdminListings.showSaveToast(
        'Change successful',
        `Enquiry status changed to ${displayStatus(change.nextStatus)}.`
      );
    } catch (error) {
      change.select.value = change.request.status;
      admin.setStatus(status, `Could not update enquiry: ${error.message}`, true);
    } finally {
      change.select.disabled = false;
      confirmStatusChange.disabled = false;
    }
  });

  window.DanjuldeAdminEnquiries = { load };
})();

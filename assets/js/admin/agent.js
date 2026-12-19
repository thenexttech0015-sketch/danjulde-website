(function () {
  const tokenKey = 'danjulde_admin_access_token';
  const token = sessionStorage.getItem(tokenKey) || '';
  const form = document.querySelector('#leasing-proposal-form');
  const formStatus = document.querySelector('#proposal-form-status');
  const historyStatus = document.querySelector('#proposal-history-status');
  const history = document.querySelector('#agent-proposals');
  const listingsBody = document.querySelector('#agent-listings');
  const listingsStatus = document.querySelector('#agent-listings-status');
  const inquiriesBody = document.querySelector('#agent-inquiries');
  const inquiriesStatus = document.querySelector('#agent-inquiries-status');
  let agentUser = null;
  let editingProposalId = null;
  let editingProposal = null;
  let editingListingId = null;

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.dataset.error = String(isError);
  }

  function resetForm() {
    editingProposalId = null;
    editingProposal = null;
    editingListingId = null;
    form.reset();
    form.querySelector('button[type="submit"]').textContent = 'Submit for Admin review';
    document.querySelector('#cancel-proposal-edit').classList.add('hidden');
  }

  function editProposal(proposal) {
    editingProposalId = proposal.id;
    editingProposal = proposal;
    document.querySelector('#proposal-title').value = proposal.title;
    document.querySelector('#proposal-category').value = proposal.category || 'real-estate';
    document.querySelector('#proposal-location').value = proposal.location;
    document.querySelector('#proposal-value').value = proposal.property_value;
    document.querySelector('#proposal-description').value = proposal.description;
    document.querySelector('#proposal-image').value = '';
    document.querySelector('#proposal-video').value = proposal.video_url || '';
    document.querySelector('#proposal-phone').value = proposal.contact_phone || '';
    form.querySelector('button[type="submit"]').textContent = 'Save pending proposal';
    document.querySelector('#cancel-proposal-edit').classList.remove('hidden');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function editListing(listing) {
    editingListingId = listing.id;
    editingProposal = { image_url: listing.image_url };
    document.querySelector('#proposal-image').value = '';
    document.querySelector('#proposal-title').value = listing.title;
    document.querySelector('#proposal-category').value = listing.category;
    document.querySelector('#proposal-location').value = listing.location || '';
    document.querySelector('#proposal-value').value = listing.price || '';
    document.querySelector('#proposal-description').value = listing.description || '';
    document.querySelector('#proposal-video').value = listing.video_url || '';
    document.querySelector('#proposal-phone').value = '';
    form.querySelector('button[type="submit"]').textContent = 'Submit listing changes for review';
    document.querySelector('#cancel-proposal-edit').classList.remove('hidden');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function render(proposals) {
    history.replaceChildren();
    if (proposals.length === 0) {
      setStatus(historyStatus, 'You have not submitted any leasing proposals yet.');
      return;
    }
    setStatus(historyStatus, '');
    for (const proposal of proposals) {
      const card = document.createElement('details');
      card.className = 'dashboard-inventory-item agent-proposal-item';
      const summaryRow = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'dashboard-inventory-summary-info';
      const title = document.createElement('h3');
      title.textContent = proposal.title;
      const subtitle = document.createElement('span');
      subtitle.className = 'dashboard-inventory-subtitle';
      subtitle.textContent = `${proposal.category.replaceAll('-', ' ')} · ${proposal.location} · ${proposal.property_value}`;
      const badges = document.createElement('span');
      badges.className = 'dashboard-inventory-summary-badges';
      const statusBadge = document.createElement('span');
      statusBadge.className = `listing-status-badge listing-status-status listing-value-${proposal.status.replaceAll('_', '-')}`;
      statusBadge.textContent = proposal.status.replaceAll('_', ' ');
      badges.append(statusBadge);
      summaryInfo.append(title, subtitle);
      summaryRow.append(summaryInfo, badges);
      const content = document.createElement('div');
      content.className = 'dashboard-inventory-content agent-proposal-content';
      const description = document.createElement('p');
      description.className = 'dashboard-inventory-request-text';
      description.textContent = proposal.description;
      const submitted = document.createElement('small');
      submitted.textContent = `Submitted ${new Date(proposal.created_at).toLocaleString()}`;
      content.append(description, submitted);
      if (proposal.status === 'pending') {
        const actions = document.createElement('div');
        actions.className = 'admin-actions proposal-actions agent-proposal-actions';
        const edit = document.createElement('button');
        edit.className = 'button button-outline';
        edit.type = 'button';
        edit.textContent = 'Edit pending proposal';
        edit.addEventListener('click', () => editProposal(proposal));
        const remove = document.createElement('button');
        remove.className = 'button button-outline';
        remove.type = 'button';
        remove.textContent = 'Delete pending proposal';
        remove.addEventListener('click', () => deleteProposal(proposal, remove, edit));
        actions.append(edit, remove);
        content.append(actions);
      } else {
        const review = document.createElement('p');
        review.className = 'agent-proposal-review';
        const reviewer = proposal.reviewed_by_email || 'Admin';
        const reviewedAt = proposal.reviewed_at
          ? new Date(proposal.reviewed_at).toLocaleString()
          : 'date unavailable';
        review.textContent = `${proposal.status === 'approved' ? 'Approved' : 'Rejected'} by ${reviewer} on ${reviewedAt}. This proposal is locked.`;
        content.append(review);
      }
      if (proposal.admin_note) {
        const note = document.createElement('p');
        note.className = 'agent-proposal-note';
        note.textContent = `Admin note: ${proposal.admin_note}`;
        content.append(note);
      }
      if (proposal.video_url) {
        const video = document.createElement('a');
        video.className = 'agent-proposal-video';
        video.href = proposal.video_url;
        video.target = '_blank';
        video.rel = 'noopener noreferrer';
        video.textContent = 'View property video';
        content.append(video);
      }
      card.append(summaryRow, content);
      history.append(card);
    }
  }

  async function loadProposals() {
    setStatus(historyStatus, 'Loading your proposals…');
    const query = new URLSearchParams({
      select: 'id,title,category,location,property_value,description,image_url,video_url,contact_phone,status,admin_note,created_at,reviewed_at,reviewed_by_email,approved_listing_id',
      order: 'created_at.desc'
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/leasing_proposals?${query}`, {
      headers: window.DanjuldeSupabase.headers(token)
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    render(await response.json());
  }

  function appendCell(row, value) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.append(cell);
    return cell;
  }

  async function loadOwnedListings() {
    setStatus(listingsStatus, 'Loading your listings…');
    const query = new URLSearchParams({
      select: 'id,title,category,price,status,availability_status,location,description,image_url,video_url',
      owner_id: `eq.${agentUser.id}`,
      order: 'created_at.desc'
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/listings?${query}`, {
      headers: window.DanjuldeSupabase.headers(token)
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    const listings = await response.json();
    listingsBody.replaceChildren();
    document.querySelector('#agent-listing-count').textContent = String(listings.length);
    if (!listings.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.colSpan = 5;
      cell.textContent = 'Approved listings will appear here.';
      row.append(cell);
      listingsBody.append(row);
    }
    for (const listing of listings) {
      const row = document.createElement('tr');
      appendCell(row, listing.title);
      appendCell(row, listing.category.replaceAll('-', ' '));
      appendCell(row, listing.price || '—');
      appendCell(row, listing.status.replaceAll('_', ' '));
      const stateCell = document.createElement('td');
      const availability = document.createElement('select');
      availability.setAttribute('aria-label', `Availability for ${listing.title}`);
      for (const [value, label] of [['available', 'Available'], ['sold', 'Sold'], ['rented', 'Rented']]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        option.selected = listing.availability_status === value;
        availability.append(option);
      }
      availability.disabled = listing.status !== 'published';
      availability.addEventListener('change', () => updateListingAvailability(listing, availability));
      stateCell.append(availability);
      if (listing.status === 'published') {
        const edit = document.createElement('button');
        edit.className = 'button button-outline proposal-action';
        edit.type = 'button';
        edit.textContent = 'Edit listing';
        edit.addEventListener('click', () => editListing(listing));
        stateCell.append(edit);
      }
      row.append(stateCell);
      listingsBody.append(row);
    }
    setStatus(listingsStatus, '');
  }

  async function updateListingAvailability(listing, select) {
    const previous = listing.availability_status;
    select.disabled = true;
    try {
      const response = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/listings?id=eq.${encodeURIComponent(listing.id)}&owner_id=eq.${encodeURIComponent(agentUser.id)}&status=eq.published`,
        {
          method: 'PATCH',
          headers: window.DanjuldeSupabase.headers(token, {
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          }),
          body: JSON.stringify({ availability_status: select.value })
        }
      );
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      if (!(await response.json()).length) throw new Error('This listing is not available for an update.');
      listing.availability_status = select.value;
      setStatus(listingsStatus, 'Listing availability updated.');
    } catch (error) {
      select.value = previous;
      setStatus(listingsStatus, error.message, true);
    } finally {
      select.disabled = listing.status !== 'published';
    }
  }

  async function loadOwnedInquiries() {
    setStatus(inquiriesStatus, 'Loading inquiries on your listings…');
    const query = new URLSearchParams({
      select: 'id,listing_id,customer_email,customer_phone,subject,details,status,created_at,listings(title)',
      order: 'created_at.desc'
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/customer_requests?${query}`, {
      headers: window.DanjuldeSupabase.headers(token)
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    const requests = await response.json();
    document.querySelector('#agent-inquiry-count').textContent = String(requests.length);
    if (requests.length) {
      try {
        const commentsQuery = new URLSearchParams({
          select: 'id,request_id,comment,created_at',
          request_id: `in.(${requests.map((request) => request.id).join(',')})`,
          order: 'created_at.asc'
        });
        const commentsResponse = await fetch(
          `${window.DanjuldeSupabase.url}/rest/v1/agent_inquiry_comments?${commentsQuery}`,
          { headers: window.DanjuldeSupabase.headers(token) }
        );
        if (!commentsResponse.ok) throw await window.DanjuldeSupabase.errorFrom(commentsResponse);
        const comments = await commentsResponse.json();
        const commentsByRequest = new Map();
        for (const comment of comments) {
          if (!commentsByRequest.has(comment.request_id)) commentsByRequest.set(comment.request_id, []);
          commentsByRequest.get(comment.request_id).push(comment);
        }
        for (const request of requests) request.comments = commentsByRequest.get(request.id) || [];
      } catch (error) {
        for (const request of requests) request.comments = [];
        setStatus(inquiriesStatus, `Inquiries loaded, but internal comments are unavailable: ${error.message}`, true);
      }
    }
    inquiriesBody.replaceChildren();
    if (!requests.length) {
      const empty = document.createElement('p');
      empty.className = 'dashboard-empty';
      empty.textContent = 'No inquiries have been received for your listings.';
      inquiriesBody.append(empty);
    }
    for (const request of requests) {
      const item = document.createElement('details');
      item.className = 'dashboard-inventory-item agent-inquiry-item';
      const summary = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'dashboard-inventory-summary-info';
      const title = document.createElement('strong');
      title.textContent = request.listings?.title || request.subject;
      const subtitle = document.createElement('span');
      subtitle.className = 'dashboard-inventory-subtitle';
      subtitle.textContent = request.subject;
      summaryInfo.append(title, subtitle);
      const summaryBadges = document.createElement('span');
      summaryBadges.className = 'dashboard-inventory-summary-badges';
      const statusBadge = document.createElement('span');
      statusBadge.className = `listing-status-badge listing-status-status listing-value-${request.status.replaceAll('_', '-')}`;
      statusBadge.textContent = request.status.replaceAll('-', ' ');
      summaryBadges.append(statusBadge);
      summary.append(summaryInfo, summaryBadges);

      const content = document.createElement('div');
      content.className = 'dashboard-inventory-content agent-inquiry-content';
      const contact = document.createElement('div');
      contact.className = 'dashboard-inventory-detail';
      const contactLabel = document.createElement('strong');
      contactLabel.textContent = 'Customer contact';
      contact.append(contactLabel);
      if (request.customer_email) {
        const email = document.createElement('a');
        email.href = `mailto:${request.customer_email}`;
        email.textContent = request.customer_email;
        contact.append(email);
      }
      if (request.customer_phone) {
        const phone = document.createElement('a');
        phone.href = `tel:${request.customer_phone}`;
        phone.textContent = request.customer_phone;
        phone.style.display = 'block';
        contact.append(phone);
      }
      const detail = document.createElement('div');
      detail.className = 'dashboard-inventory-detail dashboard-inventory-request-text';
      const detailLabel = document.createElement('strong');
      detailLabel.textContent = 'Inquiry details';
      const detailText = document.createElement('p');
      detailText.textContent = request.details || 'No additional details were provided.';
      detail.append(detailLabel, detailText);
      const received = document.createElement('div');
      received.className = 'dashboard-inventory-detail';
      const receivedLabel = document.createElement('strong');
      receivedLabel.textContent = 'Received';
      const receivedDate = document.createElement('span');
      receivedDate.textContent = new Date(request.created_at).toLocaleString();
      received.append(receivedLabel, receivedDate);
      const commentsSection = document.createElement('div');
      commentsSection.className = 'dashboard-inventory-detail agent-inquiry-comment-cell';
      const commentsLabel = document.createElement('strong');
      commentsLabel.textContent = 'Internal staff comments';
      const comments = document.createElement('div');
      comments.className = 'agent-inquiry-comments';
      comments.setAttribute('aria-label', 'Internal staff comments');
      for (const comment of request.comments || []) comments.append(createInquiryComment(comment));
      const form = document.createElement('form');
      form.className = 'agent-inquiry-comment-form';
      const input = document.createElement('textarea');
      input.maxLength = 2000;
      input.required = true;
      input.setAttribute('aria-label', `Internal comment for ${request.subject}`);
      input.placeholder = 'Add an internal note for staff…';
      const submit = document.createElement('button');
      submit.className = 'button button-outline proposal-action';
      submit.type = 'submit';
      submit.textContent = 'Add note';
      const formStatus = document.createElement('span');
      formStatus.className = 'admin-status';
      formStatus.setAttribute('role', 'status');
      formStatus.setAttribute('aria-live', 'polite');
      form.append(input, submit, formStatus);
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        submitInquiryComment(request, input, submit, formStatus, comments);
      });
      commentsSection.append(commentsLabel, comments, form);
      content.append(contact, detail, received, commentsSection);
      item.append(summary, content);
      inquiriesBody.append(item);
    }
    if (!inquiriesStatus.dataset.error || inquiriesStatus.dataset.error !== 'true') {
      setStatus(inquiriesStatus, '');
    }
  }

  function createInquiryComment(comment) {
    const note = document.createElement('p');
    note.className = 'agent-inquiry-comment';
    const text = document.createElement('span');
    text.textContent = comment.comment;
    const date = document.createElement('small');
    date.textContent = new Date(comment.created_at).toLocaleString();
    note.append(text, date);
    return note;
  }

  async function submitInquiryComment(request, input, button, status, comments) {
    const commentText = input.value.trim();
    if (!commentText) return;
    button.disabled = true;
    setStatus(status, 'Saving internal note…');
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/agent_inquiry_comments`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(token, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify({ request_id: request.id, comment: commentText })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const [savedComment] = await response.json();
      if (!savedComment) throw new Error('The internal note was not saved.');
      request.comments.push(savedComment);
      comments.append(createInquiryComment(savedComment));
      input.value = '';
      setStatus(status, 'Internal note added for staff.');
    } catch (error) {
      setStatus(status, error.message, true);
    } finally {
      button.disabled = false;
    }
  }

  async function uploadImage(file) {
    if (!file) return editingProposal?.image_url || null;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) throw new Error('Choose a JPG, PNG, WebP, or GIF image.');
    if (file.size > 5 * 1024 * 1024) throw new Error('The image must be 5 MB or smaller.');
    const extension = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'image';
    const path = `${agentUser.id}/${crypto.randomUUID()}.${extension}`;
    const response = await fetch(`${window.DanjuldeSupabase.url}/storage/v1/object/listing-images/${path}`, {
      method: 'POST',
      headers: window.DanjuldeSupabase.headers(token, {
        'Content-Type': file.type,
        'x-upsert': 'false'
      }),
      body: file
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    return `${window.DanjuldeSupabase.url}/storage/v1/object/public/listing-images/${path}`;
  }

  async function deleteProposal(proposal, deleteButton, editButton) {
    if (!window.confirm(`Delete the pending leasing proposal "${proposal.title}"?`)) return;
    deleteButton.disabled = true;
    editButton.disabled = true;
    setStatus(historyStatus, 'Deleting pending proposal…');
    try {
      const query = new URLSearchParams({
        id: `eq.${proposal.id}`,
        status: 'eq.pending',
        select: 'id'
      });
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/leasing_proposals?${query}`, {
        method: 'DELETE',
        headers: window.DanjuldeSupabase.headers(token, {
          Prefer: 'return=representation'
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      if ((await response.json()).length === 0) {
        throw new Error('This proposal is no longer pending and cannot be deleted.');
      }
      if (editingProposalId === proposal.id) resetForm();
      await loadProposals();
    } catch (error) {
      setStatus(historyStatus, error.message, true);
      deleteButton.disabled = false;
      editButton.disabled = false;
    }
  }

  async function initialize() {
    if (!token) {
      window.location.replace('staff-login.html');
      return;
    }
    try {
      agentUser = await window.DanjuldeSupabase.getUser(token);
      const role = agentUser.app_metadata?.role;
      if (role === 'admin' || role === 'secretary') {
        window.location.replace('admin.html');
        return;
      }
      if (role !== 'agent') {
        throw new Error('This account does not have Agent access.');
      }
      document.querySelector('#agent-email').textContent = agentUser.email || '';
      document.querySelector('#agent-profile-name').value = agentUser.user_metadata?.full_name || '';
      document.querySelector('#agent-profile-phone').value = agentUser.user_metadata?.phone || '';
      await Promise.all([loadProposals(), loadOwnedListings(), loadOwnedInquiries()]);
    } catch (error) {
      sessionStorage.removeItem(tokenKey);
      sessionStorage.setItem('danjulde_staff_login_notice', error.message);
      window.location.replace('staff-login.html');
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!agentUser) {
      setStatus(formStatus, 'Please sign in again before submitting a proposal.', true);
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus(formStatus, editingProposalId
      ? 'Saving your pending proposal…'
      : 'Submitting your leasing proposal…');
    try {
      const proposal = {
        title: document.querySelector('#proposal-title').value.trim(),
        category: document.querySelector('#proposal-category').value,
        location: document.querySelector('#proposal-location').value.trim(),
        property_value: document.querySelector('#proposal-value').value.trim(),
        description: document.querySelector('#proposal-description').value.trim(),
        video_url: document.querySelector('#proposal-video').value.trim() || null,
        contact_phone: document.querySelector('#proposal-phone').value.trim() || null
      };
      const selectedImage = document.querySelector('#proposal-image').files[0];
      if (!selectedImage && !editingProposal?.image_url && !editingListingId) {
        throw new Error('Upload an image for this listing.');
      }
      proposal.image_url = await uploadImage(selectedImage);
      if (editingListingId) {
        const response = await fetch(
          `${window.DanjuldeSupabase.url}/rest/v1/listings?id=eq.${encodeURIComponent(editingListingId)}&owner_id=eq.${encodeURIComponent(agentUser.id)}&status=eq.published`,
          {
            method: 'PATCH',
            headers: window.DanjuldeSupabase.headers(token, {
              'Content-Type': 'application/json',
              Prefer: 'return=representation'
            }),
            body: JSON.stringify({
              title: proposal.title,
              category: proposal.category,
              location: proposal.location,
              price: proposal.property_value,
              description: proposal.description,
              image_url: proposal.image_url,
              video_url: proposal.video_url
            })
          }
        );
        if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
        if (!(await response.json()).length) throw new Error('This listing is not available for editing.');
        resetForm();
        setStatus(formStatus, 'Listing changes submitted for Admin review; the previous published listing remains safe until reviewed.');
        await Promise.all([loadProposals(), loadOwnedListings()]);
        return;
      }
      const updateQuery = new URLSearchParams({
        id: `eq.${editingProposalId}`,
        status: 'eq.pending',
        select: 'id'
      });
      const response = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/leasing_proposals${editingProposalId ? `?${updateQuery}` : ''}`,
        {
        method: editingProposalId ? 'PATCH' : 'POST',
        headers: window.DanjuldeSupabase.headers(token, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify(editingProposalId
          ? proposal
          : { ...proposal, created_by: agentUser.id })
        }
      );
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      if ((await response.json()).length === 0) {
        throw new Error('This proposal is no longer pending and cannot be changed.');
      }
      const wasEditing = Boolean(editingProposalId);
      resetForm();
      setStatus(formStatus, wasEditing
        ? 'Pending proposal updated.'
        : 'Leasing proposal submitted. You can edit or delete it while it is pending; Admin review locks it.');
      await Promise.all([loadProposals(), loadOwnedListings()]);
    } catch (error) {
      setStatus(formStatus, error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector('#cancel-proposal-edit').addEventListener('click', resetForm);

  document.querySelector('#agent-sign-out').addEventListener('click', () => {
    sessionStorage.removeItem(tokenKey);
    window.location.assign('staff-login.html');
  });

  initialize();
})();

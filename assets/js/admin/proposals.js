(function () {
  const admin = window.DanjuldeAdmin;
  const body = document.querySelector('#proposals-body');
  const status = document.querySelector('#proposals-status');
  const historyBody = document.querySelector('#proposal-history-body');
  const historyStatus = document.querySelector('#proposal-history-status');

  function appendCell(row, value) {
    const cell = document.createElement('td');
    cell.textContent = value;
    row.append(cell);
    return cell;
  }

  function render(proposals) {
    body.replaceChildren();
    if (proposals.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.textContent = 'There are no leasing proposals to review.';
      row.append(cell);
      body.append(row);
      return;
    }

    for (const proposal of proposals) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-inventory-cell';
      const item = document.createElement('details');
      item.className = 'dashboard-inventory-item';
      const summary = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'dashboard-inventory-summary-info';
      const title = document.createElement('strong');
      title.textContent = proposal.title;
      const category = document.createElement('span');
      category.className = 'dashboard-inventory-subtitle';
      category.textContent = proposal.category.replaceAll('-', ' ');
      summaryInfo.append(title, category);
      const badge = document.createElement('span');
      badge.className = 'review-status review-status-pending';
      badge.textContent = 'Pending review';
      const summaryBadges = document.createElement('span');
      summaryBadges.className = 'dashboard-inventory-summary-badges';
      summaryBadges.append(badge);
      summary.append(summaryInfo, summaryBadges);

      const content = document.createElement('div');
      content.className = 'dashboard-inventory-content';
      const addDetail = (labelText, value) => {
        const detail = document.createElement('div');
        detail.className = 'dashboard-inventory-detail';
        const label = document.createElement('strong');
        label.textContent = labelText;
        const text = document.createElement('span');
        text.textContent = value || '—';
        detail.append(label, text);
        content.append(detail);
      };
      addDetail('Agent email', proposal.agent_email || 'Email unavailable');
      addDetail('Agent phone', proposal.contact_phone || '—');
      addDetail('Location', proposal.location);
      addDetail('Property value', proposal.property_value);
      addDetail('Submitted', new Date(proposal.created_at).toLocaleString());
      const requestDetails = document.createElement('div');
      requestDetails.className = 'dashboard-inventory-detail dashboard-inventory-request-text';
      const requestLabel = document.createElement('strong');
      requestLabel.textContent = 'Proposal details';
      const requestText = document.createElement('p');
      requestText.textContent = proposal.description || 'No proposal details were provided.';
      requestDetails.append(requestLabel, requestText);
      content.append(requestDetails);
      const actionCell = document.createElement('div');
      actionCell.className = 'dashboard-inventory-review-actions';
      const note = document.createElement('input');
      note.type = 'text';
      note.maxLength = 500;
      note.placeholder = 'Optional note';
      note.setAttribute('aria-label', `Review note for ${proposal.title}`);
      const approve = document.createElement('button');
      approve.className = 'button button-approve proposal-action';
      approve.type = 'button';
      approve.textContent = 'Approve';
      const reject = document.createElement('button');
      reject.className = 'button button-outline proposal-action';
      reject.type = 'button';
      reject.textContent = 'Reject';
      approve.addEventListener('click', () => review(proposal, 'approve', note, approve, reject));
      reject.addEventListener('click', () => review(proposal, 'reject', note, approve, reject));
      actionCell.append(note, approve, reject);
      content.append(actionCell);
      item.append(summary, content);
      cell.append(item);
      row.append(cell);
      body.append(row);
    }
  }

  function renderHistory(proposals) {
    historyBody.replaceChildren();
    if (proposals.length === 0) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.textContent = 'There are no reviewed leasing proposals yet.';
      row.append(cell);
      historyBody.append(row);
      return;
    }

    for (const proposal of proposals) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-inventory-cell';
      const item = document.createElement('details');
      item.className = 'dashboard-inventory-item';
      const summary = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'dashboard-inventory-summary-info';
      const title = document.createElement('strong');
      title.textContent = proposal.title;
      const subtitle = document.createElement('span');
      subtitle.className = 'dashboard-inventory-subtitle';
      subtitle.textContent = proposal.agent_email || 'Email unavailable';
      summaryInfo.append(title, subtitle);
      const badge = document.createElement('span');
      badge.className = `listing-status-badge listing-status-status listing-value-${proposal.status}`;
      badge.textContent = proposal.status === 'approved' ? 'Approved' : 'Rejected';
      const summaryBadges = document.createElement('span');
      summaryBadges.className = 'dashboard-inventory-summary-badges';
      summaryBadges.append(badge);
      summary.append(summaryInfo, summaryBadges);
      const content = document.createElement('div');
      content.className = 'dashboard-inventory-content';
      const addDetail = (labelText, value) => {
        const detail = document.createElement('div');
        detail.className = 'dashboard-inventory-detail';
        const label = document.createElement('strong');
        label.textContent = labelText;
        const text = document.createElement('span');
        text.textContent = value || '—';
        detail.append(label, text);
        content.append(detail);
      };
      addDetail('Decision', proposal.status === 'approved' ? 'Approved' : 'Rejected');
      addDetail('Reviewed by', proposal.reviewed_by_email || 'Admin not recorded');
      addDetail('Review note', proposal.admin_note || '—');
      addDetail('Reviewed', proposal.reviewed_at ? new Date(proposal.reviewed_at).toLocaleString() : 'Date unavailable');
      addDetail('Published listing', proposal.approved_listing_id ? `#${proposal.approved_listing_id}` : '—');
      item.append(summary, content);
      cell.append(item);
      row.append(cell);
      historyBody.append(row);
    }
  }

  async function fetchProposals(query) {
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/leasing_proposals?${query}`, {
      headers: admin.authHeaders()
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    return response.json();
  }

  async function reviewAgentListing(listing, decision, note, approve, reject) {
    approve.disabled = true;
    reject.disabled = true;
    admin.setStatus(listingReviewStatus, `${decision === 'approve' ? 'Approving' : 'Rejecting'} ${listing.title}…`);
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/rpc/review_agent_listing`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({
          p_listing_id: listing.id,
          p_decision: decision,
          p_review_note: note.value.trim() || null
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      await Promise.all([load(), window.DanjuldeAdminListings.load(), loadListingManagement()]);
      admin.setStatus(listingReviewStatus, `Agent listing edit ${decision === 'approve' ? 'approved' : 'rejected'}.`);
    } catch (error) {
      admin.setStatus(listingReviewStatus, error.message, true);
      approve.disabled = false;
      reject.disabled = false;
    }
  }

  const listingReviewBody = document.querySelector('#agent-listing-review-body');
  const listingReviewStatus = document.querySelector('#agent-listing-review-status');
  const listingManagementBody = document.querySelector('#listing-management-body');
  const listingManagementStatus = document.querySelector('#listing-management-status');

  async function loadListingManagement() {
    const query = new URLSearchParams({
      select: 'id,title,category,owner_id,status,is_featured,availability_status,agent_email',
      order: 'created_at.desc'
    });
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/listings?${query}`, {
      headers: admin.authHeaders()
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
    const listings = await response.json();
    listingManagementBody.replaceChildren();
    if (!listings.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.textContent = 'No listings found.';
      row.append(cell);
      listingManagementBody.append(row);
    }
    for (const listing of listings) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'listing-management-cell';
      const details = document.createElement('details');
      details.className = 'listing-management-item';
      const summary = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'listing-management-summary-info';
      const title = document.createElement('strong');
      title.textContent = listing.title;
      const category = document.createElement('span');
      category.className = 'listing-management-category';
      category.textContent = listing.category.replaceAll('-', ' ');
      summaryInfo.append(title, category);
      const summaryBadges = document.createElement('span');
      summaryBadges.className = 'listing-management-summary-badges';
      const statusBadge = makeListingBadge(document.createElement('span'), listing.status, 'status');
      const featuredBadge = makeListingBadge(document.createElement('span'), listing.is_featured ? 'featured' : 'standard', 'featured');
      const availabilityBadge = makeListingBadge(document.createElement('span'), listing.availability_status, 'availability');
      summaryBadges.append(statusBadge, featuredBadge, availabilityBadge);
      summary.append(summaryInfo, summaryBadges);
      const content = document.createElement('div');
      content.className = 'listing-management-content';
      const owner = document.createElement('p');
      owner.className = 'listing-management-owner';
      owner.textContent = listing.owner_id ? 'Agent listing' : 'Company listing';
      const controlsPanel = document.createElement('div');
      controlsPanel.className = 'listing-management-controls';
      const controls = [];
      const staged = {};
      for (const [field, values, labels] of [
        ['status', listing.status === 'pending_review'
          ? ['pending_review', 'published', 'unpublished']
          : ['published', 'unpublished'],
        listing.status === 'pending_review'
          ? ['Pending review', 'Published', 'Unpublished']
          : ['Published', 'Unpublished']],
        ['is_featured', [true, false], ['Featured', 'Not featured']],
        ['availability_status', ['available', 'sold', 'rented'], ['Available', 'Sold', 'Rented']]
      ]) {
        const select = document.createElement('select');
        select.setAttribute('aria-label', `${field.replaceAll('_', ' ')} for ${listing.title}`);
        values.forEach((value, index) => {
          const option = document.createElement('option');
          option.value = String(value);
          option.textContent = labels[index];
          select.append(option);
        });
        select.value = String(listing[field]);
        select.disabled = listing.owner_id !== null && field === 'status'
          && listing.status === 'pending_review';
        select.dataset.listingField = field;
        controls.push(select);
        const label = document.createElement('label');
        label.className = 'listing-management-control';
        const labelText = document.createElement('span');
        labelText.textContent = field === 'status' ? 'Visibility' :
          field === 'is_featured' ? 'Featured status' : 'Availability';
        label.append(labelText, select);
        select.addEventListener('change', () => {
          staged[field] = field === 'is_featured' ? select.value === 'true' : select.value;
          if (staged[field] === listing[field]) delete staged[field];
          save.disabled = !Object.keys(staged).length;
          details.classList.toggle('listing-row-dirty', !save.disabled);
        });
        controlsPanel.append(label);
      }
      const actions = document.createElement('div');
      actions.className = 'listing-management-actions';
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'button listing-save-button';
      save.textContent = 'Save changes';
      save.disabled = true;
      save.addEventListener('click', () => saveListingChanges(
        listing, staged, controls, save, details, { statusBadge, featuredBadge, availabilityBadge }
      ));
      actions.append(save);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'button button-outline proposal-action';
      remove.textContent = 'Delete listing';
      remove.addEventListener('click', () => deleteListing(listing, remove));
      actions.append(remove);
      content.append(owner, controlsPanel, actions);
      details.append(summary, content);
      cell.append(details);
      row.append(cell);
      listingManagementBody.append(row);
    }
    admin.setStatus(listingManagementStatus, '');
    listingReviewBody.replaceChildren();
    const reviewQuery = new URLSearchParams({
      select: 'id,title,category,price,description,owner_id,agent_email,review_snapshot',
      status: 'eq.pending_review',
      order: 'created_at.asc'
    });
    const reviewResponse = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/listings?${reviewQuery}`, {
      headers: admin.authHeaders()
    });
    if (!reviewResponse.ok) throw await window.DanjuldeSupabase.errorFrom(reviewResponse);
    const pending = await reviewResponse.json();
    if (!pending.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-empty';
      cell.textContent = 'No Agent edits are awaiting review.';
      row.append(cell);
      listingReviewBody.append(row);
    }
    for (const listing of pending) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.className = 'dashboard-inventory-cell';
      const item = document.createElement('details');
      item.className = 'dashboard-inventory-item';
      const summary = document.createElement('summary');
      const summaryInfo = document.createElement('span');
      summaryInfo.className = 'dashboard-inventory-summary-info';
      const title = document.createElement('strong');
      title.textContent = listing.title;
      const category = document.createElement('span');
      category.className = 'dashboard-inventory-subtitle';
      category.textContent = listing.category.replaceAll('-', ' ');
      summaryInfo.append(title, category);
      const summaryBadges = document.createElement('span');
      summaryBadges.className = 'dashboard-inventory-summary-badges';
      if (listing.price) {
        const priceBadge = document.createElement('span');
        priceBadge.className = 'listing-status-badge listing-status-featured listing-value-standard';
        priceBadge.textContent = listing.price;
        summaryBadges.append(priceBadge);
      }
      const pendingBadge = document.createElement('span');
      pendingBadge.className = 'review-status review-status-pending';
      pendingBadge.textContent = 'Pending review';
      summaryBadges.append(pendingBadge);
      summary.append(summaryInfo, summaryBadges);

      const content = document.createElement('div');
      content.className = 'dashboard-inventory-content';
      const agentDetail = document.createElement('div');
      agentDetail.className = 'dashboard-inventory-detail';
      const agentLabel = document.createElement('strong');
      agentLabel.textContent = 'Agent';
      const agentEmail = document.createElement('span');
      agentEmail.textContent = listing.agent_email || 'Agent email unavailable';
      agentDetail.append(agentLabel, agentEmail);
      const valueDetail = document.createElement('div');
      valueDetail.className = 'dashboard-inventory-detail';
      const valueLabel = document.createElement('strong');
      valueLabel.textContent = 'Value';
      const valueText = document.createElement('span');
      valueText.textContent = listing.price || 'Not specified';
      valueDetail.append(valueLabel, valueText);
      const requestDetails = document.createElement('div');
      requestDetails.className = 'dashboard-inventory-detail dashboard-inventory-request-text';
      const requestLabel = document.createElement('strong');
      requestLabel.textContent = 'Requested changes';
      const requestDescription = document.createElement('p');
      requestDescription.textContent = listing.description || 'No request details were provided.';
      requestDetails.append(requestLabel, requestDescription);
      const actions = document.createElement('div');
      actions.className = 'dashboard-inventory-review-actions';
      const note = document.createElement('input');
      note.type = 'text';
      note.maxLength = 500;
      note.placeholder = 'Optional review note';
      const approve = document.createElement('button');
      approve.type = 'button';
      approve.className = 'button button-approve proposal-action';
      approve.textContent = 'Approve';
      const reject = document.createElement('button');
      reject.type = 'button';
      reject.className = 'button button-outline proposal-action';
      reject.textContent = 'Reject';
      approve.addEventListener('click', () => reviewAgentListing(listing, 'approve', note, approve, reject));
      reject.addEventListener('click', () => reviewAgentListing(listing, 'reject', note, approve, reject));
      actions.append(note, approve, reject);
      content.append(agentDetail, valueDetail, requestDetails, actions);
      item.append(summary, content);
      cell.append(item);
      row.append(cell);
      listingReviewBody.append(row);
    }
  }

  function makeListingBadge(cell, value, kind) {
    const badge = document.createElement('span');
    badge.className = `listing-status-badge listing-status-${kind} listing-value-${String(value).replaceAll('_', '-')}`;
    badge.textContent = String(value).replaceAll('_', ' ');
    cell.replaceChildren(badge);
    return badge;
  }

  async function saveListingChanges(listing, staged, controls, button, row, badges) {
    if (!Object.keys(staged).length) return;
    const changes = { ...staged };
    const payload = Object.fromEntries(Object.entries(changes).map(([field, value]) => [
      field,
      field === 'is_featured' ? value === true : value
    ]));
    button.disabled = true;
    button.textContent = 'Saving…';
    controls.forEach((control) => { control.disabled = true; });
    admin.setStatus(listingManagementStatus, `Saving changes to "${listing.title}"…`);
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/listings?id=eq.${encodeURIComponent(listing.id)}`, {
        method: 'PATCH',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        }),
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      if (!(await response.json()).length) throw new Error('Listing could not be updated.');
      Object.assign(listing, changes);
      makeListingBadge(badges.statusBadge.parentElement, listing.status, 'status');
      makeListingBadge(badges.featuredBadge.parentElement, listing.is_featured ? 'featured' : 'standard', 'featured');
      makeListingBadge(badges.availabilityBadge.parentElement, listing.availability_status, 'availability');
      Object.keys(changes).forEach((field) => delete staged[field]);
      row.classList.remove('listing-row-dirty');
      admin.setStatus(listingManagementStatus, `Changes to "${listing.title}" saved.`);
    } catch (error) {
      admin.setStatus(listingManagementStatus, error.message, true);
    } finally {
      controls.forEach((control) => {
        control.disabled = listing.owner_id !== null
          && control.dataset.listingField === 'status'
          && listing.status === 'pending_review';
      });
      button.textContent = 'Save changes';
      button.disabled = !Object.keys(staged).length;
    }
  }

  async function deleteListing(listing, button) {
    if (!window.confirm(`Permanently delete "${listing.title}"?`)) return;
    button.disabled = true;
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/listings?id=eq.${encodeURIComponent(listing.id)}`, {
        method: 'DELETE',
        headers: admin.authHeaders()
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      await Promise.all([loadListingManagement(), window.DanjuldeAdminListings.load()]);
      admin.setStatus(listingManagementStatus, 'Listing deleted.');
    } catch (error) {
      admin.setStatus(listingManagementStatus, error.message, true);
      button.disabled = false;
    }
  }

  async function load() {
    admin.setStatus(status, 'Loading leasing proposals…');
    admin.setStatus(historyStatus, 'Loading review history…');
    const pendingQuery = new URLSearchParams({
      select: 'id,title,category,location,property_value,description,created_at,agent_email,contact_phone',
      status: 'eq.pending',
      order: 'created_at.asc'
    });
    const historyQuery = new URLSearchParams({
      select: 'id,title,agent_email,status,admin_note,reviewed_at,reviewed_by_email,approved_listing_id',
      status: 'neq.pending',
      order: 'reviewed_at.desc'
    });
    const [pending, reviewed] = await Promise.all([
      fetchProposals(pendingQuery),
      fetchProposals(historyQuery),
      loadListingManagement()
    ]);
    render(pending);
    renderHistory(reviewed);
    admin.setStatus(status, '');
    admin.setStatus(historyStatus, '');
  }

  async function review(proposal, decision, note, approve, reject) {
    approve.disabled = true;
    reject.disabled = true;
    admin.setStatus(status, `${decision === 'approve' ? 'Approving' : 'Rejecting'} ${proposal.title}…`);
    try {
      const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/rpc/review_leasing_proposal`, {
        method: 'POST',
        headers: window.DanjuldeSupabase.headers(admin.accessToken, {
          'Content-Type': 'application/json'
        }),
        body: JSON.stringify({
          p_proposal_id: proposal.id,
          p_decision: decision,
          p_admin_note: note.value.trim() || null
        })
      });
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      await Promise.all([
        load(),
        window.DanjuldeAdminListings.load()
      ]);
      admin.setStatus(status, `Leasing proposal ${decision === 'approve' ? 'approved and published' : 'rejected'}.`);
    } catch (error) {
      admin.setStatus(status, error.message, true);
      approve.disabled = false;
      reject.disabled = false;
    }
  }

  window.DanjuldeAdminProposals = { load };
})();

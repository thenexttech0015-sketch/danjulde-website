(function () {
  const token = sessionStorage.getItem('danjulde_admin_access_token');
  if (!token) return;

  const dashboardLink = document.querySelector('#staff-dashboard-link');
  const loginLink = document.querySelector('#public-login-link');
  const footerLoginLink = document.querySelector('#public-footer-login-link');
  const preview = document.querySelector('#staff-published-view');
  const listings = document.querySelector('#staff-published-listings');
  const status = document.querySelector('#staff-published-status');

  function createListingCard(listing) {
    const card = document.createElement('article');
    card.className = 'staff-published-card';

    if (listing.image_url) {
      const image = document.createElement('img');
      image.src = listing.image_url;
      image.alt = listing.title || 'Published listing';
      image.loading = 'lazy';
      card.append(image);
    }

    const content = document.createElement('div');
    content.className = 'staff-published-card-content';

    const category = document.createElement('p');
    category.className = 'staff-published-category';
    category.textContent = String(listing.category || 'Listing').replaceAll('-', ' ');

    const title = document.createElement('h3');
    title.textContent = listing.title || 'Untitled listing';

    const location = document.createElement('p');
    location.textContent = listing.location || 'Location available on request';

    const description = document.createElement('p');
    description.textContent = listing.description || 'Contact us for more information.';

    const price = document.createElement('strong');
    price.textContent = listing.price || 'Enquire for details';

    content.append(category, title, location, description, price);
    card.append(content);
    return card;
  }

  async function showStaffHome(user) {
    const role = user.app_metadata?.role;
    if (!['admin', 'secretary', 'agent'].includes(role)) return;

    const roleName = role.charAt(0).toUpperCase() + role.slice(1);
    dashboardLink.href = role === 'agent' ? 'agent.html' : 'admin.html';
    dashboardLink.textContent = `${roleName} Dashboard`;
    dashboardLink.hidden = false;
    loginLink.hidden = true;
    footerLoginLink.hidden = true;
    preview.hidden = false;

    try {
      const query = new URLSearchParams({
        select: 'id,title,category,location,price,description,image_url',
        status: 'eq.published',
        order: 'created_at.desc'
      });
      const response = await fetch(
        `${window.DanjuldeSupabase.url}/rest/v1/listings?${query}`,
        { headers: window.DanjuldeSupabase.headers(token) }
      );
      if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);
      const publishedListings = await response.json();
      if (!Array.isArray(publishedListings)) {
        throw new Error('The published listings response was invalid.');
      }

      listings.replaceChildren(...publishedListings.map(createListingCard));
      status.textContent = publishedListings.length
        ? `${publishedListings.length} published listing${publishedListings.length === 1 ? '' : 's'}.`
        : 'There are no published listings yet.';
    } catch (error) {
      status.textContent = `Published listings could not be loaded: ${error.message}`;
      status.dataset.error = 'true';
      console.error('Unable to load published listings for staff homepage view:', error);
    }
  }

  window.DanjuldeSupabase.getUser(token)
    .then(showStaffHome)
    .catch((error) => {
      console.warn('Staff homepage view is unavailable because the session could not be verified:', error.message);
    });
})();

const SUPABASE_URL = 'https://iorezlnnzfppdjbissgz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';

async function loadSupabaseListings() {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/listings?select=*&status=eq.published&order=created_at.desc`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Accept: 'application/json'
      }
    });

    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);

    const listings = await response.json();
    if (!Array.isArray(listings)) throw new Error('Supabase returned an invalid listings response.');

    const catalog = document.querySelector('#all-products-grid');
    const catalogStatus = document.querySelector('#all-products-status');
    const customerCatalogStatus = document.querySelector('#customer-products-status');
    const requestListing = document.querySelector('#request-listing');
    if (catalog) {
      catalog.replaceChildren(...listings.map(createServiceCard));
    }
    const productCountMessage = listings.length
      ? `${listings.length} published product${listings.length === 1 ? '' : 's'} available.`
      : 'There are no published products yet. Please check back soon.';
    if (catalogStatus) catalogStatus.textContent = productCountMessage;
    if (customerCatalogStatus) customerCatalogStatus.textContent = productCountMessage;
    if (requestListing) {
      requestListing.replaceChildren(new Option('General enquiry', ''));
      for (const listing of listings) {
        requestListing.add(new Option(
          `${listing.title} (${String(listing.category || 'listing').replaceAll('-', ' ')})`,
          String(listing.id)
        ));
      }
    }
    if (!listings.length) return;

    renderPropertyListings(listings.filter((listing) => {
      return ['real-estate', 'property', 'residential', 'commercial'].includes(normalizeCategory(listing.category));
    }));

    renderStayListings(listings.filter((listing) => {
      return ['accommodation', 'stay', 'hotel', 'guesthouse', 'resort'].includes(normalizeCategory(listing.category));
    }));
    const pageCategories = categoryForPage();
    if (pageCategories) {
      const categoryListings = listings.filter((listing) =>
        pageCategories.includes(normalizeCategory(listing.category))
      );
      const grid = document.querySelector('.listing-grid');
      if (grid && categoryListings.length) {
        grid.replaceChildren(...categoryListings.slice(0, 12).map(createServiceCard));
      }
    }
    if (typeof window.syncMatchingListingCards === 'function') {
      await window.syncMatchingListingCards();
    }
  } catch (error) {
    console.warn('Supabase listings unavailable:', error.message);
    const catalogStatus = document.querySelector('#all-products-status');
    const customerCatalogStatus = document.querySelector('#customer-products-status');
    const errorMessage = 'Products could not be loaded right now. Please try again later.';
    if (catalogStatus) catalogStatus.textContent = errorMessage;
    if (customerCatalogStatus) customerCatalogStatus.textContent = errorMessage;
  }
}

function createServiceCard(listing) {
  const card = document.createElement('article');
  card.className = 'listing-card';
  card.dataset.listingId = String(listing.id);
  card.dataset.category = normalizeCategory(listing.category);
  card.dataset.location = listing.location || '';
  card.dataset.price = listing.price || '';
  card.dataset.description = listing.description || '';
  const image = document.createElement('img');
  image.src = listing.image_url || '';
  image.alt = listing.title || 'Danjulde listing';
  image.loading = 'lazy';
  const body = document.createElement('div');
  body.className = 'listing-copy';
  const label = document.createElement('span');
  label.className = 'listing-label';
  label.textContent = `${String(listing.category || 'Listing').replaceAll('-', ' ')}${listing.location ? ` · ${listing.location}` : ''}`;
  const title = document.createElement('h3');
  title.textContent = listing.title || 'Danjulde listing';
  const description = document.createElement('p');
  description.textContent = [listing.description, listing.price].filter(Boolean).join(' · ');
  const link = document.createElement('a');
  link.className = 'listing-whatsapp';
  link.href = makeWhatsAppUrl(listing.title);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Ask on WhatsApp';
  body.append(label, title, description, link);
  card.append(image, body);
  return card;
}

function normalizeCategory(category) {
  return String(category || '').trim().toLowerCase().replace(/[_ ]+/g, '-');
}

function categoryForPage() {
  const path = location.pathname.toLowerCase();
  if (path.endsWith('/automobiles.html')) return ['automobile', 'automobiles'];
  if (path.endsWith('/foreign-exchange.html')) return ['foreign-exchange'];
  if (path.endsWith('/commercial-shops.html')) return ['commercial'];
  if (path.endsWith('/accommodation.html')) return ['accommodation', 'stay', 'hotel', 'guesthouse', 'resort'];
  if (path.endsWith('/travel.html')) return ['travel', 'tours', 'tour'];
  if (path.endsWith('/real-estate.html')) return ['real-estate', 'property', 'residential'];
  return null;
}

function makeWhatsAppUrl(title) {
  const message = `Hello Danjulde Nig. Ltd, I am interested in ${title}.`;
  return `https://wa.me/2349162368390?text=${encodeURIComponent(message)}`;
}

function createPropertyCard(listing) {
  const card = document.createElement('article');
  card.className = 'property-card';
  card.dataset.matchTitle = String(listing.match_title || listing.title || '').trim().toLocaleLowerCase();
  card.dataset.listingId = String(listing.id);
  card.dataset.category = normalizeCategory(listing.category);
  card.dataset.location = listing.location || '';
  card.dataset.price = listing.price || '';
  card.dataset.description = listing.description || '';

  const imageWrap = document.createElement('div');
  imageWrap.className = 'property-image';
  const image = document.createElement('img');
  image.src = listing.image_url || '';
  image.alt = listing.title || 'Danjulde property listing';
  image.loading = 'lazy';
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = listing.availability_status === 'sold'
    ? 'Sold'
    : listing.availability_status === 'rented'
      ? 'Rented'
      : 'Available';
  imageWrap.append(image, tag);

  const body = document.createElement('div');
  body.className = 'property-body';
  const location = document.createElement('p');
  location.className = 'property-location';
  location.textContent = listing.location || 'Location details on request';
  const title = document.createElement('h3');
  title.textContent = listing.title || 'Property listing';
  const description = document.createElement('p');
  description.className = 'property-details';
  description.textContent = [listing.description, listing.price].filter(Boolean).join(' · ')
    || 'Contact our team for property details';
  const price = document.createElement('div');
  price.className = 'property-price';
  const label = document.createElement('span');
  label.textContent = 'Enquire now';
  const link = document.createElement('a');
  link.className = 'listing-whatsapp';
  link.href = makeWhatsAppUrl(listing.title);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Ask on WhatsApp';
  price.append(label, link);
  body.append(location, title, description, price);
  card.append(imageWrap, body);
  return card;
}

function renderPropertyListings(listings) {
  if (!listings.length) return;
  const grid = document.querySelector('.property-grid');
  if (!grid) return;
  grid.replaceChildren(...listings.slice(0, 6).map(createPropertyCard));
}

function createStayCard(listing) {
  const card = document.createElement('article');
  card.className = 'stay-card';
  card.dataset.matchTitle = String(listing.match_title || listing.title || '').trim().toLocaleLowerCase();
  card.dataset.listingId = String(listing.id);
  card.dataset.category = normalizeCategory(listing.category);
  card.dataset.location = listing.location || '';
  card.dataset.price = listing.price || '';
  card.dataset.description = listing.description || '';
  const image = document.createElement('img');
  image.src = listing.image_url || '';
  image.alt = listing.title || 'Danjulde accommodation listing';
  image.loading = 'lazy';

  const body = document.createElement('div');
  body.className = 'stay-body';
  const location = document.createElement('span');
  location.className = 'stay-location';
  location.textContent = listing.location || 'Accommodation · Ask for details';
  const title = document.createElement('h3');
  title.textContent = listing.title || 'Accommodation listing';

  const security = document.createElement('div');
  security.className = 'security';
  const mark = document.createElement('b');
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = '!';
  const securityText = document.createElement('span');
  securityText.textContent = listing.security_rating || 'Security rating: pending';
  const small = document.createElement('small');
  small.textContent = 'Confirm current safety details before booking';
  securityText.append(small);
  security.append(mark, securityText);

  const link = document.createElement('a');
  link.className = 'listing-whatsapp';
  link.href = makeWhatsAppUrl(listing.title);
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Ask on WhatsApp';

  body.append(location, title, security, link);
  card.append(image, body);
  return card;
}

function renderStayListings(listings) {
  if (!listings.length) return;
  const grid = document.querySelector('.stay-grid');
  if (!grid) return;
  grid.replaceChildren(...listings.slice(0, 6).map(createStayCard));
}

loadSupabaseListings();

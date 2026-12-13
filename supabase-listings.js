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
    if (!Array.isArray(listings) || listings.length === 0) return;

    renderPropertyListings(listings.filter((listing) => {
      return ['real-estate', 'property', 'residential', 'commercial'].includes(normalizeCategory(listing.category));
    }));

    renderStayListings(listings.filter((listing) => {
      return ['accommodation', 'stay', 'hotel', 'guesthouse', 'resort'].includes(normalizeCategory(listing.category));
    }));
    if (typeof window.syncMatchingListingCards === 'function') {
      await window.syncMatchingListingCards();
    }
  } catch (error) {
    console.warn('Supabase listings unavailable:', error.message);
  }
}

function normalizeCategory(category) {
  return String(category || '').trim().toLowerCase().replace(/[_ ]+/g, '-');
}

function makeWhatsAppUrl(title) {
  const message = `Hello Danjulde Nig. Ltd, I am interested in ${title}.`;
  return `https://wa.me/2349162368390?text=${encodeURIComponent(message)}`;
}

function createPropertyCard(listing) {
  const card = document.createElement('article');
  card.className = 'property-card';
  card.dataset.matchTitle = String(listing.match_title || listing.title || '').trim().toLocaleLowerCase();

  const imageWrap = document.createElement('div');
  imageWrap.className = 'property-image';
  const image = document.createElement('img');
  image.src = listing.image_url || '';
  image.alt = listing.title || 'Danjulde property listing';
  image.loading = 'lazy';
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = 'Available';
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
  description.textContent = listing.description || 'Contact our team for property details';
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

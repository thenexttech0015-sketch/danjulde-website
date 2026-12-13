const LISTING_SYNC_SUPABASE_URL = 'https://iorezlnnzfppdjbissgz.supabase.co';
const LISTING_SYNC_ANON_KEY = 'sb_publishable_n-WoYEuUgBMbI20o2m_8QQ_WeCNGErs';

function normalizeListingTitle(title) {
  return String(title || '').trim().toLocaleLowerCase();
}

function listingWhatsAppUrl(listing) {
  const details = [listing.description, listing.location, listing.price].filter(Boolean).join('\n');
  const message = [
    'Hello Danjulde Nig. Ltd,',
    `I am interested in ${listing.title}.`,
    details ? `Details: ${details}` : ''
  ].filter(Boolean).join('\n');
  return `https://wa.me/2349162368390?text=${encodeURIComponent(message)}`;
}

function updateListingCard(card, listing) {
  const title = card.querySelector('h3');
  if (!title) return;
  if (!card.dataset.matchTitle) card.dataset.matchTitle = normalizeListingTitle(title.textContent);

  title.textContent = listing.title || title.textContent;
  const image = card.querySelector('img');
  if (image && listing.image_url) {
    image.src = listing.image_url;
    image.alt = listing.title || image.alt;
  }

  if (card.classList.contains('stay-card')) {
    const location = card.querySelector('.stay-location');
    if (location && listing.location) location.textContent = listing.location;
    const security = card.querySelector('.security span');
    if (security && listing.security_rating) security.firstChild.textContent = listing.security_rating;
  } else {
    const details = card.querySelector('.listing-copy > p');
    if (details && listing.description) details.textContent = listing.description;
    const propertyDetails = card.querySelector('.property-details');
    if (propertyDetails && listing.description) propertyDetails.textContent = listing.description;
    const location = card.querySelector('.property-location');
    if (location && listing.location) location.textContent = listing.location;
    const price = card.querySelector('.property-price strong');
    if (price && listing.price) price.textContent = listing.price;
  }

  const link = card.querySelector('.listing-whatsapp');
  if (link) {
    link.href = listingWhatsAppUrl(listing);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}

async function syncMatchingListingCards() {
  try {
    const response = await fetch(`${LISTING_SYNC_SUPABASE_URL}/rest/v1/listings?select=*&status=eq.published&order=created_at.desc`, {
      headers: {
        apikey: LISTING_SYNC_ANON_KEY,
        Authorization: `Bearer ${LISTING_SYNC_ANON_KEY}`,
        Accept: 'application/json'
      }
    });
    if (!response.ok) throw new Error(`Supabase returned ${response.status}`);
    const listings = await response.json();
    const listingsByTitle = new Map();
    for (const listing of listings) {
      const key = normalizeListingTitle(listing.match_title || listing.title);
      if (key && !listingsByTitle.has(key)) listingsByTitle.set(key, listing);
    }

    document.querySelectorAll('.listing-card, .property-card, .stay-card').forEach((card) => {
      const title = card.querySelector('h3');
      const key = card.dataset.matchTitle || normalizeListingTitle(title?.textContent);
      const listing = listingsByTitle.get(key);
      if (listing) updateListingCard(card, listing);
    });
  } catch (error) {
    console.warn('Shared card details unavailable:', error.message);
  }
}

window.syncMatchingListingCards = syncMatchingListingCards;
syncMatchingListingCards();
window.setInterval(() => {
  if (document.visibilityState === 'visible') syncMatchingListingCards();
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncMatchingListingCards();
});

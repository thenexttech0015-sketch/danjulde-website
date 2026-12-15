(function () {
  const tokenKey = 'danjulde_customer_access_token';
  const pendingLinkKey = 'danjulde_pending_whatsapp_url';
  const pendingInquiryKey = 'danjulde_pending_whatsapp_inquiry';
  const activeSubmissions = new WeakSet();

  function getCustomerLoginRoute() {
    const saved = sessionStorage.getItem(tokenKey);
    if (!saved) return 'signup.html';
    try {
      const session = JSON.parse(saved);
      const expiresAt = Number(session.expires_at || 0) * 1000;
      if (
        session.user?.app_metadata?.role === 'customer'
        && session.access_token
        && expiresAt > Date.now()
      ) {
        return null;
      }
      sessionStorage.removeItem(tokenKey);
      return session.user?.app_metadata?.role === 'customer' ? 'login.html' : 'signup.html';
    } catch {
      sessionStorage.removeItem(tokenKey);
      return 'login.html';
    }
  }

  function getPageCategory() {
    const path = location.pathname.toLowerCase();
    if (path.endsWith('/automobiles.html')) return 'automobile';
    if (path.endsWith('/foreign-exchange.html')) return 'foreign-exchange';
    if (path.endsWith('/commercial-shops.html')) return 'commercial';
    if (path.endsWith('/accommodation.html')) return 'accommodation';
    if (path.endsWith('/hotel-booking.html')) return 'hotel';
    if (path.endsWith('/travel.html')) return 'travel';
    if (path.endsWith('/real-estate.html')) return 'real-estate';
    return '';
  }

  function getCardInquiry(link) {
    const card = link.closest('.listing-card, .property-card, .stay-card');
    if (!card) return null;

    const title = card.querySelector('h3')?.textContent.trim();
    const category = String(card.dataset.category || getPageCategory()
      || (card.classList.contains('property-card') ? 'real-estate' : '')
      || (card.classList.contains('stay-card') ? 'accommodation' : ''))
      .trim()
      .toLowerCase()
      .replace(/[_ ]+/g, '-');
    if (!title || !category) return null;

    const description = card.dataset.description
      || card.querySelector('.listing-copy p, .property-details')?.textContent.trim()
      || '';
    const location = card.dataset.location
      || card.querySelector('.property-location, .stay-location, .listing-label')?.textContent.trim()
      || '';

    return {
      listingId: card.dataset.listingId || '',
      title,
      category,
      description,
      location,
      price: card.dataset.price || '',
      destination: link.href
    };
  }

  function showFeedback(link, message, isError = false) {
    let feedback = link.parentElement.querySelector('.customer-inquiry-feedback');
    if (!feedback) {
      feedback = document.createElement('p');
      feedback.className = 'customer-inquiry-feedback';
      feedback.setAttribute('role', 'status');
      feedback.setAttribute('aria-live', 'polite');
      link.insertAdjacentElement('afterend', feedback);
    }
    feedback.textContent = message;
    feedback.dataset.error = String(isError);
  }

  async function openWhatsApp(link, inquiry, session) {
    const popup = window.open('about:blank', '_blank');
    link.setAttribute('aria-disabled', 'true');
    showFeedback(link, 'Recording your enquiry…');
    try {
      const destination = await window.DanjuldeCustomerInquiries.submit(inquiry, session);
      showFeedback(link, 'Your enquiry was sent to our team. Opening WhatsApp…');
      if (popup) {
        popup.location = destination;
      } else {
        window.location.assign(destination);
      }
    } catch (error) {
      if (popup) popup.close();
      showFeedback(link, `Could not record your enquiry: ${error.message}`, true);
    } finally {
      link.removeAttribute('aria-disabled');
      activeSubmissions.delete(link);
    }
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href*="wa.me/"]');
    if (!link) return;
    if (activeSubmissions.has(link)) {
      event.preventDefault();
      return;
    }

    const destination = new URL(link.href);
    if (destination.protocol !== 'https:' || destination.hostname !== 'wa.me') return;

    const inquiry = getCardInquiry(link);
    const loginRoute = getCustomerLoginRoute();
    if (!inquiry) {
      if (!loginRoute) return;
      event.preventDefault();
      sessionStorage.setItem(pendingLinkKey, destination.href);
      window.location.assign(loginRoute);
      return;
    }
    event.preventDefault();
    event.preventDefault();
    const session = JSON.parse(sessionStorage.getItem(tokenKey) || 'null');
    if (loginRoute) {
      inquiry.destination = destination.href;
      sessionStorage.setItem(pendingLinkKey, destination.href);
      sessionStorage.setItem(pendingInquiryKey, JSON.stringify(inquiry));
      window.location.assign(loginRoute);
      return;
    }

    activeSubmissions.add(link);
    openWhatsApp(link, inquiry, session);
  });
})();

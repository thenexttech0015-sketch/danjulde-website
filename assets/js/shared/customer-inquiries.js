(function () {
  const pendingLinkKey = 'danjulde_pending_whatsapp_url';
  const pendingInquiryKey = 'danjulde_pending_whatsapp_inquiry';

  function safeWhatsAppUrl(value) {
    try {
      const destination = new URL(value);
      return destination.protocol === 'https:' && destination.hostname === 'wa.me'
        ? destination
        : null;
    } catch {
      return null;
    }
  }

  function buildMessage(inquiry, user) {
    const metadata = user.user_metadata || {};
    const lines = [
      `Hello Danjulde Nig. Ltd, I am interested in ${inquiry.title}.`,
      `Category: ${inquiry.category.replaceAll('-', ' ')}`,
      inquiry.location ? `Location: ${inquiry.location}` : '',
      inquiry.price ? `Price/value: ${inquiry.price}` : '',
      inquiry.description ? `Details: ${inquiry.description}` : '',
      metadata.full_name ? `Customer: ${metadata.full_name}` : '',
      user.email ? `Email: ${user.email}` : '',
      metadata.phone ? `Phone: ${metadata.phone}` : ''
    ].filter(Boolean);
    return lines.join('\n');
  }

  async function submit(inquiry, session) {
    if (!session?.access_token || session.user?.app_metadata?.role !== 'customer') {
      throw new Error('Please sign in with your Customer account to send this enquiry.');
    }
    if (!inquiry.title || !inquiry.category) {
      throw new Error('Product details are missing, so this enquiry could not be recorded.');
    }
    const supportedCategories = new Set([
      'real-estate', 'residential', 'commercial', 'automobile',
      'automobiles', 'foreign-exchange', 'accommodation', 'hotel', 'travel',
      'tours', 'tour', 'property', 'stay', 'guesthouse', 'resort'
    ]);
    if (!supportedCategories.has(inquiry.category)) {
      throw new Error(`The "${inquiry.category}" category is not supported for enquiries yet.`);
    }

    const message = buildMessage(inquiry, session.user);
    const details = message;
    const payload = {
      user_id: session.user.id,
      listing_id: /^\d+$/.test(String(inquiry.listingId || ''))
        ? String(inquiry.listingId)
        : null,
      customer_phone: session.user.user_metadata?.phone || null,
      service_type: inquiry.category,
      subject: `WhatsApp enquiry: ${inquiry.title}`.slice(0, 160),
      details
    };
    const response = await fetch(`${window.DanjuldeSupabase.url}/rest/v1/customer_requests`, {
      method: 'POST',
      headers: window.DanjuldeSupabase.headers(session.access_token, {
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      }),
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw await window.DanjuldeSupabase.errorFrom(response);

    const destination = safeWhatsAppUrl(inquiry.destination);
    if (!destination) throw new Error('The WhatsApp destination is invalid.');
    destination.searchParams.set('text', message);
    return destination.href;
  }

  async function submitPending(session) {
    const inquiryText = sessionStorage.getItem(pendingInquiryKey);
    const savedLink = sessionStorage.getItem(pendingLinkKey);
    if (!inquiryText && !savedLink) return null;

    const destination = safeWhatsAppUrl(savedLink);
    if (!destination) throw new Error('The saved WhatsApp destination is invalid.');

    if (!inquiryText) {
      sessionStorage.removeItem(pendingLinkKey);
      return destination.href;
    }

    const inquiry = JSON.parse(inquiryText);
    inquiry.destination = destination.href;
    const finalUrl = await submit(inquiry, session);
    sessionStorage.removeItem(pendingInquiryKey);
    sessionStorage.removeItem(pendingLinkKey);
    return finalUrl;
  }

  window.DanjuldeCustomerInquiries = { submit, submitPending };
})();

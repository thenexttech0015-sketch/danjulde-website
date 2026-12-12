document.querySelectorAll('.listing-card, .property-card, .stay-card').forEach((card) => {
  const link = card.querySelector('.listing-whatsapp');
  if (!link) return;

  const title = card.querySelector('h3')?.textContent.trim() || 'Danjulde listing';
  const image = card.querySelector('img')?.src || '';
  const details = card.querySelector('p')?.textContent.trim()
    || card.querySelector('.property-details')?.textContent.trim()
    || card.querySelector('.security')?.textContent.trim()
    || '';

  const message = [
    'Hello Danjulde Nig. Ltd,',
    `I am interested in ${title}.`,
    details ? `Details: ${details}` : '',
    image ? `Photo: ${image}` : ''
  ].filter(Boolean).join('\n');

  link.href = `https://wa.me/2349162368390?text=${encodeURIComponent(message)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
});

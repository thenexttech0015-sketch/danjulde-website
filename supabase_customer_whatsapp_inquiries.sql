-- Expand enquiry categories so product-card WhatsApp enquiries can be recorded
-- with the listing's actual service category.
alter table public.customer_requests
  drop constraint if exists customer_requests_service_type_check;

alter table public.customer_requests
  add constraint customer_requests_service_type_check
  check (service_type in (
    'real-estate', 'residential', 'commercial', 'automobile', 'automobiles',
    'foreign-exchange', 'accommodation', 'hotel', 'travel', 'tours', 'tour',
    'property', 'stay', 'guesthouse', 'resort'
  ));

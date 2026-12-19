# Danjulde Nig. Ltd Website

## Maintenance segments

Public HTML pages remain at the repository root so existing page URLs continue
to work. Feature behavior and styling are grouped under `assets/` by
responsibility. Use the segment below that matches the feature being changed.

### 1. Public website and service categories

- Pages: `index.html`, `about.html`, `services.html`,
  `real-estate.html`, `accommodation.html`, `travel.html`,
  `hotel-booking.html`, `foreign-exchange.html`, `automobiles.html`, and
  `commercial-shops.html`
- Styles: `assets/css/home.css`, `about.css`, `services.css`, and shared
  `assets/css/site.css`
- Scripts: `assets/js/pages/home.js`,
  `assets/js/pages/hotel-booking.js`, and `assets/js/shared/site.js`
- Listings and product cards: `assets/js/listings/supabase-listings.js`,
  `listing-sync.js`, and `listing-whatsapp.js`

### 2. Customer account

The customer account is a distinct feature segment. Its page remains
`account.html`; its authentication, dashboard, and request behavior lives in
`assets/js/customer/`.

- Sign in: `login.html` and `assets/js/customer/login.js`
- Sign up: `signup.html` and `assets/js/customer/signup.js`
- Customer name and phone number are collected during registration and stored
  in Supabase Auth user metadata.
- Customer dashboard and session restoration: `account.html` and
  `assets/js/customer/account.js`
- Existing customers can open the Profile button on the dashboard to update
  their name and phone number.
- Browse published listings in their matching service category:
  category pages and `assets/js/listings/supabase-listings.js`
- Browse service categories: category cards in `account.html`, styled by
  `assets/css/account.css`
- Submit enquiries and bookings: the request form in `account.html` and
  `assets/js/customer/requests.js`
- View personal request history: the request-history section in `account.html`
  and rendering/session behavior in `assets/js/customer/account.js`
- Customer-gated WhatsApp contact:
  `assets/js/listings/customer-whatsapp-gate.js`
- Product-card WhatsApp clicks are recorded as customer enquiries for the
  Admin/Secretary dashboard before opening WhatsApp. The exact product and
  customer contact details are included in the saved enquiry.
- Apply `supabase_customer_whatsapp_inquiries.sql` to an existing project to
  allow enquiries for every supported listing category.
- Shared customer styles: `assets/css/account.css`

When changing a customer account feature, update only its matching page,
script, or stylesheet where possible. If the stored request data changes, also
update `supabase_setup.sql` and the existing-project migration as appropriate.

### 3. Admin and Secretary dashboard

- Pages: `staff-login.html` and `admin.html`
- Shared staff authentication, state, and navigation:
  `assets/js/admin/login.js`, `state.js`, and `dashboard.js`
- Listing management: `assets/js/admin/listings.js`
- Customer enquiries: `assets/js/admin/enquiries.js`
- Roles and Agent accounts: `assets/js/admin/roles.js`
- Shared Admin styles: `assets/css/admin.css`

Keep `admin.html` focused on dashboard markup and place each dashboard
workflow in its corresponding `assets/js/admin/` feature file.

### 4. Agent workspace and listing review

- Agent workspace: `agent.html` and `assets/js/admin/agent.js`
- Agent invitation acceptance: `agent-invite.html` and
  `assets/js/admin/agent-invite.js`
- Agent proposals, edit review, and listing approvals:
  `assets/js/admin/proposals.js`
- Admin invitation and account management:
  `assets/js/admin/roles.js`
- Server-side invitation function:
  `supabase/functions/admin-invite-agent/`

Agent listings and edits remain subject to Admin review. Proposal approval and
rejection are retained in shared history for Agents and Admins.

### 5. Blog and site settings

- Public blog: `blog.html` and `assets/js/shared/blog.js`
- Admin content and site settings: `admin.html` and
  `assets/js/admin/content.js`
- Public site-wide setting application: `assets/js/shared/site.js`

### 6. Shared services and database

- Shared Supabase API and authentication helpers:
  `assets/js/shared/supabase.js`
- New-project schema: `supabase_setup.sql`
- Existing-project migrations: `supabase_agent_role.sql` and
  `supabase_customer_whatsapp_inquiries.sql`. Run
  `supabase_agent_inquiry_comments.sql` in the Supabase SQL Editor to restrict
  inquiry status updates to Admin/Secretary and enable staff-only Agent comments.
- Never expose the Supabase service-role key in browser code. The invitation
  Edge Function uses Supabase-provided server-side secrets.

## Project conventions

- Keep page URLs at the repository root; put page-specific CSS and JavaScript
  in the corresponding `assets/css/` and `assets/js/` feature segments.
- Keep shared presentation in `assets/css/site.css` and shared browser
  behavior in `assets/js/shared/`.
- Load scripts in dependency order: shared helpers first, feature scripts next,
  and page initialization last.
- The homepage and customer dashboard show published database listings across
  categories. WhatsApp contact requires an active Customer session; an
  unauthenticated visitor is sent through sign-up or sign-in first.
- Email alerts for enquiries are not enabled because no transactional email
  delivery workflow is configured.
- The site uses plain HTML, CSS, and JavaScript; no build step is required.

# Danjulde Nig. Ltd Website

## Project layout

Public HTML pages remain at the repository root so existing page URLs continue to work. Styles and JavaScript are grouped under `assets/` by responsibility.

### Pages

- `index.html` — homepage and company enquiry/booking entry points
- `about.html` — company profile
- `services.html` — services catalogue
- `real-estate.html`, `accommodation.html`, `travel.html`, `hotel-booking.html`, `foreign-exchange.html`, `automobiles.html`, `commercial-shops.html` — service pages
- `login.html` — customer sign-in
- `signup.html` — customer registration
- `account.html` — signed-in customer requests and request history
- `staff-login.html` — Admin and Secretary sign-in
- `admin.html` — staff dashboard
- `agent.html` — Agent workspace for leasing proposals
- `agent-invite.html` — invited Agents set their password before entering the workspace

### Assets

- `assets/css/site.css` — shared service-page design
- `assets/css/home.css`, `about.css`, `services.css` — page-specific presentation
- `assets/css/account.css`, `admin.css` — account and dashboard presentation
- `assets/js/shared/supabase.js` — shared Supabase URL, request headers, auth, and error handling
- `assets/js/shared/site.js` — shared footer year and public site-setting updates
- `assets/js/customer/` — customer login, signup, account session/history, and request submission
- `assets/js/admin/` — staff login, dashboard state/navigation, listings, enquiries, and role management
- `assets/js/admin/agent.js`, `agent-invite.js`, `proposals.js`, `content.js`, `roles.js` — Agent workspace and Admin listing, inquiry, content, setting, and account management
- `assets/js/listings/` — listing synchronization, listing rendering, and WhatsApp links
- `supabase/functions/admin-invite-agent/` — Admin-authorized Edge Function for secure Agent invitations
- `assets/js/pages/` — homepage and hotel reservation page behavior

## Where to make changes

- Update customer login or registration behavior in `assets/js/customer/login.js` or `signup.js`.
- Update customer request fields in `account.html` and submission behavior in `assets/js/customer/requests.js`. Update the database setup in `supabase_setup.sql` when the stored request shape changes.
- Update dashboard behavior in the matching `assets/js/admin/` feature file; keep `admin.html` focused on dashboard markup.
- Agents can submit category-specific listings with an uploaded image, property value, and optional video link. New listings remain pending until Admin approval. Agents can edit their own published listings (edits return to review), change availability, manage inquiries on their listings, and update their profile and password.
- Admins can manage all listings, inquiries, Agent accounts, blog posts, and public site settings. Agent leasing proposal approvals and rejections are retained in a shared history for Agents and Admins, including the decision, reviewer, timestamp, and review note.
- The homepage displays every published database listing across product categories. WhatsApp contact links require an active Customer session; unauthenticated visitors are sent through sign-up or sign-in, and the intended product enquiry resumes after authentication.
- For an existing Supabase project, apply `supabase_agent_role.sql` in the SQL editor. Deploy the Agent invitation function with the Supabase CLI (`supabase functions deploy admin-invite-agent`) and add the deployed site's `agent-invite.html` URL to the project's allowed redirect URLs. Set the Edge Function secret `AGENT_INVITE_REDIRECT_URL` to that exact page URL. The function uses Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`; never expose the service-role key to the browser. New project setup is also reflected in `supabase_setup.sql`.
- Email alerts for inquiries are not enabled: this project has no configured transactional email delivery workflow for listing inquiry notifications.
- Put shared presentation in `assets/css/site.css` and page-specific styles in the matching stylesheet under `assets/css/`.
- Keep scripts loaded in dependency order: shared scripts first, feature state/helpers next, page initialization last.

The site uses plain HTML, CSS, and JavaScript; no build step is required.

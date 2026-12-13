# Project memory

## Product intent & audience

- Dr. Apple: e-commerce platform (products, brands, categories, banners) with a dedicated real estate section, "Dr. Apple Homes" (`/homes`), separate from shop/products.
- Admin dashboard for full CRUD: products (multi-image), banners, brands/categories, property listings; public storefront + Discover page with Homes promo.
- Audience: shoppers and property seekers (Nigeria-focused; Supabase region chosen accordingly); admins manage content.

## Brand personality & voice

- Premium, clean real estate marketplace feel for Homes while staying recognisably Dr. Apple brand.
- Admin copy: plain-language errors, no internal jargon; success confirmations after key operations.

## Visual design & UX direction

- Custom-styled admin modals for errors/success — never browser alerts; dedupe notifications; no sensitive DB info or stack traces exposed.
- Product form: multi-image upload (max 6, reorderable, first image = main), previews, live 160-char description counter, brand/category autocomplete.
- Homes landing: property cards (image, title, location, price, type tag, details button); filterable by tags: Self-Contained, Mini Flat, 1–3 Bedroom Apartment, Duplex, Penthouse, Bungalow, Mansion, Studio Apartment, Terrace House.
- Logo morph: Dr. Apple logo transitions to Homes logo on `/homes`; fallback crossfade acceptable; no stretching/distortion; desktop + mobile.
- Homepage banners: no blur/gradient overlays — images stay sharp; text readability via positioning. Slideshow falls back to built-in slides until user adds banners.
- Contact map: iframe must not be nested in a link (pan/zoom opens Google Maps).
- Nav: "Home" renamed to "Discover" (same route); Homes promo section added to Discover without disrupting layout.

## Decisions, constraints & rationale

- Stack: Vite + React; JSX/Tailwind/Lucide per `.bolt/prompt`; `@/` alias for imports. Codebase fully converted to `.jsx`/`.js` (Stage 0 complete); lint clean, build succeeds.
- App connected to user's own Supabase project; products, brands, categories, and properties tables in place — six sample property listings seeded live from DB.
- Properties use a separate `properties` table/structure — never mixed with shop products.
- Categories and brands moved from hardcoded frontend values to DB tables with dedupe.
- Supabase config via environment variables; only anon/publishable key in frontend; service-role key never in frontend or shared. Keep auth references and secure storage notes; never store keys/passwords in memory.
- Known bug fixes at root cause: product edit wipes previous images; no file type/size validation; map iframe-in-link; banner blur (resolved via overlay removal).
- Implement in stages without breaking existing functionality; no placeholder buttons or non-functional forms; all DB ops persistent.
- Stage order: 0 JSX conversion ✅ → DB tables/migration ✅ → remaining: 1 create owner/admin account in Supabase (guided, interactive) → 2 user adds first four banners via new Banners screen → 3 full end-to-end QA pass and fixes.

## Open questions & assumptions

- Awaiting owner account creation in user's Supabase dashboard (guided step-by-step); admin dashboard currently has no login.
- Awaiting user to add first four banners; slideshow uses fallback slides until then.
- Dr. Apple Homes logo image to be supplied by user; exact visual reference pending.
- Assumed admin role model (owner + admins in `profiles`) carries over with RLS policies — to verify during account setup.
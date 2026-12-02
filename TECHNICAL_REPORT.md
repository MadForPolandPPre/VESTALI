# Help & Volunteer (`app/(app)/aiuto`) — Technical Report

## 1. Implemented Functionality
- **Dual-Role Community Network:** Supports requesting help (`everyday`, `companionship`, `health_support`), volunteering (default OFF, with pause/resume and deactivation), and users acting in both roles simultaneously.
- **Request Lifecycle & Server-Side Expiration:** Supports `open`, `offer_received`, `accepted`, `in_progress`, `completed`, `cancelled`, and `expired`. `sync_expired_requests()` transitions expired open requests server-side, prevents new offers past `expires_at`, and hides expired requests from discovery 24 hours post-expiration while retaining historical records.
- **Volunteer Preferences & Conflict Guard:** Configurable categories, hard exclusions (e.g., no driving, no heavy lifting, remote-only, no night), radius, intercity/remote/international toggles, days/time slots, and a ±2-hour overlap check preventing conflicting volunteer commitments.
- **Discovery & Interactive Map Boundary:** List and interactive radial map views with city/browser geolocation fallback, radius filters (`5–250 km`), and privacy-preserving approximate areas.
- **Messaging, Notifications & Safety:** Request-scoped chat unlocked upon offer submission, dismissible in-app notifications (`delivery_channels` ready for email/push), symmetrical user blocking, reporting, transparent verification badges (explicitly disclaiming medical qualifications), emergency `112` banner, and a moderator queue.

## 2. Database Changes (`supabase/migrations/20261202000000_help_volunteer.sql`)
- Extended `public.profiles` with `country_code`, `timezone`, `area_label`, `approx_lat/lng`, `verification_level`, `is_moderator`, and `is_suspended`.
- Added `volunteer_profiles`, `assistance_requests`, `volunteer_offers`, `conversations`, `messages`, `notifications`, `user_blocks`, `moderation_reports`, the `discoverable_requests` view (`with (security_invoker = true)`), and `sync_expired_requests()`.

## 3. Security & Authorization
- Every new table enforces Row Level Security (RLS).
- `discoverable_requests` masks `private_address` at the database view layer unless `auth.uid()` is the requester or an accepted volunteer (`is_accepted_volunteer`).
- `is_blocked_between` prevents blocked users from viewing each other's requests, submitting offers, or sending messages.
- Moderator access to conversations is restricted via RLS to threads linked to an `open` or `investigating` moderation report.

## 4. External Integrations & Known Limitations
- **Geocoding & Map Tiles:** Uses a built-in city centroid lookup + browser `navigator.geolocation` (rounded to ~1.1 km for privacy) and an interactive SVG/CSS radial map. To connect MapLibre GL or OpenStreetMap Nominatim in production, plug the tile URL / geocoding endpoint into `resolveApproxCoordinates` and `RequestMapView.tsx`.
- **Push/Email Delivery:** `notifications.delivery_channels` defaults to `['in_app']` and is structured for a Supabase Edge Function webhook to dispatch email/web-push alerts.
- **Scheduled Expiration Cron:** `sync_expired_requests()` runs automatically on page load and before offer submission; enabling `pg_cron` in Supabase (`select cron.schedule('*/5 * * * *', 'select public.sync_expired_requests()');`) will also trigger expiration notifications when no users are actively browsing.

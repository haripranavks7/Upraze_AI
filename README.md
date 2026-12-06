# Production connection checklist

1. Create a Supabase project and run `schema.sql` in its SQL editor.
2. In Supabase Auth, enable Google and set the authorised callback URL for the deployed VIT Hub domain.
3. Add only the public Supabase URL and **anon** key to the web application. Keep service-role credentials in server-side functions only.
4. Use a server-side Edge Function for moderation, matching, Reddit API calls, the 48-hour confession cleanup, and admin metrics. The browser must never decide approval status or hold API secrets.
5. Create a private Storage bucket for listing uploads; validate image type/size server-side and publish only reviewed images.
6. Restrict the admin dashboard with server-side role checks (`profiles.is_admin`) and record every moderation action in an audit log.

The current UI is intentionally a local prototype. It does not transmit personal data or impersonate a live service until these credentials, server functions, moderation policies, and college approval are in place.

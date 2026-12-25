# The Underground — activation checklist

The front end is static; the database is not provisioned by this repository. Until configuration is supplied, the page explicitly disables posting.

1. Create a dedicated Supabase project. Apply `supabase/underground.sql` in the private SQL editor once.
2. Enable anonymous sign-ins in Supabase Auth. Configure CAPTCHA protection with Cloudflare Turnstile; use a site key restricted to dirtycity.xyz and a secret held only in the Supabase dashboard. Enable Auth rate limits. Do not enable guest posting until the CAPTCHA requirement is verified server-side.
3. Set the project URL, public publishable key and Turnstile public site key in `underground-config.js`. Never commit the database password, secret/service-role key or CAPTCHA secret.
4. Test on a preview site: anonymous reads, guest posting after CAPTCHA, pending post invisible in a separate session, moderator approval, replies and idempotent likes. Verify unsigned write calls fail, private tables are inaccessible, markup is displayed as plain text, oversized messages/links fail, and rate limits work. Test mobile Safari and the movie homepage.
5. Merge only after the end-to-end checks pass. No user email, password or wallet connection is requested; Supabase and CAPTCHA providers may process network and guest-session metadata. Publish appropriate privacy and community rules before opening.

## Moderation
All posts/replies start unapproved. In the private Supabase SQL editor, inspect the queue:
```sql
select id, category, body, created_at from underground.posts where not approved order by created_at;
```
Approve only after reviewing; use the SQL comments in the migration to approve or delete a selected post. Remove scams, harassment, personal data, illegal material and spam. Do not share database access with guests. Establish a daily moderation and retention routine; review provider quotas and abandoned anonymous accounts.

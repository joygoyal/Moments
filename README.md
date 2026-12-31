# Our Diary — shared scrapbook
A two-person private diary with vintage page folding, photos, handwriting notes, optional decorations, persistent storage and separate sign-in accounts.

## Updating an existing Gravity deployment

Deploy the project to the existing Render service first, then build and deploy the Cloudflare Worker from the same revision. Keep the existing database, API origin and secrets. Captions use the existing entry metadata. Both members can use the cover bell for new entry and heart alerts. Only new entries alert the partner. If a transfer is interrupted, keep the form open and retry to check whether the entry already reached the server.

## Gravity on Cloudflare Workers

The Worker serves the web interface and proxies private requests to Gravity's existing Render API. Keep Render and its PostgreSQL database running. The API can still take time to wake. No database secrets are needed at Cloudflare.

1. In Workers & Pages, connect the Moments repository, branch `main`, root directory `/`. Use the Worker name `gravity` or change the name in `wrangler.jsonc` to match your Gravity Worker.
2. Use Node 24.14 or newer within 24.x. Build with `npm ci --include=dev && npm run build`. Deploy with `npx wrangler@4 deploy`.
3. Confirm that `API_ORIGIN` points to your own Gravity service before deploying. Anyone forking this code must change it to their own backend. Never point it at an unrelated diary.
4. Sign in on the new domain and enable notifications again if desired. Sessions and notification permissions belong to each origin. Existing accounts and entries remain in the same database.

For a local build check, run the build, then `npm test` and `npx wrangler@4 deploy --dry-run`. Use `npm start` with DATABASE_URL unset for a separate SQLite test diary. Wrangler dev uses the configured API, which defaults to production.

The server signs entries from the authenticated account. Photos show the author’s display name. Each selected photo can have a caption of up to 100 characters. Nearby photo previews are held in memory, and opening a photo loads the original. Use Decorate to drag from the tray onto an occupied page, or select a decoration and tap the page.

## Deploy independently on Render
This archive is a fresh, standalone project. It contains no personal photos, memories, accounts, passwords, or migration code. Do not replace another diary installation with it.

1. Create a new GitHub repository, for example `our-diary`. Extract the archive so package.json is at the repository root, then commit and push. Keep the repository private if you prefer; the deployed web app can still be public.
2. Create a new Neon project and PostgreSQL database dedicated exclusively to Our Diary. Copy its connection string. Do not reuse another application's database or credentials.
3. Create a new Render Node Web Service linked to the new repository (or use the included render.yaml as a Blueprint).
4. Build command: `npm ci --include=dev && npm run build`. Start command: `npm start`. Health check: `/healthz`. Node 24.x is specified in package.json and render.yaml.
5. Set the Render environment variable `DATABASE_URL` to the new Neon connection string; never commit it. No other application-specific secrets or initial accounts are required.
6. Deploy. Startup creates the independent `our_diary_*` tables automatically. Open the new service URL and create the first user account. There are no seeded accounts or diary entries.

## New users
- Create an account with display name, username and password (minimum 8 characters). Longer unique passwords are recommended.
- Choose Create invitation and share the private link with one person.
- The recipient creates an account or signs in and explicitly accepts. New links invalidate old ones; a link is single use and expires after 7 days.
- Once both accounts join, either may set the shared diary name. Either may rename it later.
- Every new pair has a separate storage namespace. Signatures are set by the server. Only the author can edit a note/photo entry in the first five minutes. Either member can decorate existing pages any time.
- One diary per account in this release. Create an account and accept an invite before creating your own invite. Invitations are manually shared, not emailed.

## Local development
Node 24.x, npm ci --include=dev, npm run build, npm test, npm start. Open http://127.0.0.1:3000. Local SQLite databases are in data/ with project-specific filenames. Production refuses local SQLite on Render.

## Before a broad public launch
This is a small beta, not an audited production service. No email verification/password recovery, diary exit/transfer, account deletion, automated backups, abuse reporting or storage quota yet. Add those and have authentication/authorization independently reviewed before widespread promotion. Sessions and invitations are hashed, passwords salted and hashed, cookies HttpOnly/SameSite and Secure on Render, POST requests origin checked. Data uses server-side access control, not end-to-end encryption. Rate limiting is in-process, so add durable per-account/per-IP abuse limits for wider scale. The free Render and Neon tiers have limited storage, transfer and availability; photo uploads can consume that budget. Monitor usage, limit access initially and prepare backup/export procedures.

## Shared collection and Thinking of you
For an update, keep your current service settings and its own existing database. No migration or additional variables are required. Include collection.js, hearts.js and the updated src/ and tests/ files. Run npm ci --include=dev, then npm run build and npm test.

The eight starting decorations remain available. The pair unlocks a sealed letter, cherries, moon, butterfly, tulip, strawberry, teacup and forget-me-nots at 1, 3, 5, 8, 12, 16, 20 and 25 entries. Each entry counts once, including older entries. Swipe the decoration strip horizontally on small screens.

Tap the heart on the cover or in the book header. Each member's latest heart waits for the other person to dismiss it. The visible cover or book checks on opening, when the tab becomes visible and every 20 seconds. Optional device alerts are available from the bell. Sends have a 30-second cooldown.

## Heart alerts and the living desk

Update the entire project in its own repository, including package-lock.json, push.js, public/ and src/. Keep the existing database and deploy over HTTPS. The first startup generates VAPID keys once in the application object store. Protect the database and its backups. The optional VAPID_SUBJECT can be a contact mailto URL. Otherwise the app uses the Render external URL or site origin. No additional service account is needed.

### Two-device check
1. Sign in to the same diary as two different members on two devices.
2. On the receiving device, tap the bell next to Thinking of you on the cover. Allow notifications and look for the red dot. On iPhone, first add the site to the Home Screen and open it there.
3. Background the diary on that device. Send a heart from the other member. Tap the alert to return to the diary. Opening the diary still shows the latest undismissed heart even if push fails.
4. Tap the bell again to turn off alerts. Explicit sign-out removes the device registration. Enable the bell again after signing back in.

Delivery depends on the browser, push provider and device permissions. Alerts are generic and contain no member names, photos or notes. The app attempts delivery to up to eight registered devices per member and removes expired endpoints on 404 or 410. Browser alerts are best effort and expire after one hour if undelivered.

The desk uses the viewer's device time with a gradual dawn starting at 05:30 and dusk ending at 19:30. It requests no location. Reduced motion stops flower and petal movement.

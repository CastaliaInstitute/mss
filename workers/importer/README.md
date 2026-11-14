# Share a holiday link into MSS

The static `/add/` page receives links without a backend. The protected Worker at
`import.castalia.institute` reads a page, uses Workers AI to sort it, presents an
editable review, then commits the confirmed change to the MSS repository. The
existing Pages pipeline validates and publishes it. Receiving a URL never writes
to the calendar or starts inference by itself.

## iPhone / iPad

Safari/iOS does not implement the PWA manifest's inbound Web Share Target API.
Installing MSS on the Home Screen alone does not make it an iOS share destination.
Use an **Add to MSS** Shortcut, configured as described on
[the receiving page](https://mss.castalia.institute/add/):

1. Show in Share Sheet; accept URLs and Safari Web Pages.
2. Get URLs from Shortcut Input → Get First Item.
3. URL Encode that first URL.
4. Text: `https://mss.castalia.institute/add/?url=` followed immediately by the
   URL Encoded Text variable.
5. Open URLs using that Text.

This opens the receiving page in the browser; launching the installed standalone
PWA instead is controlled by iOS. A signed, distributable Shortcut has not been
created: Apple Shortcut signing needs a compatible Apple device. The steps above
can be created directly on the user's iPhone. Android Chromium can instead use
the manifest's `share_target` after installation; other browsers can paste links.

## Provisioning and activation

The public receiving page is live independently of the AI backend. Until deployment
and a real authenticated test succeed, keep `public/import.json` disabled.

1. Configure Cloudflare deployment access for Workers, Workers AI, and the custom
   domain `import.castalia.institute`. Inference uses the account's Workers AI
   allowance/billing. Select an available structured-output text model using
   `AI_MODEL`; verify current model availability before activation.
2. Create a Cloudflare Access self-hosted application covering the **entire**
   importer domain, with login allowed only for `custodian@castalia.institute`.
   Store its team hostname and application audience in the settings below.
   Configure a separate, more-specific Access bypass application for **only**
   `/health`, allowing CI readiness checks. Never bypass `/api/*` or the full
   importer domain. The Worker also verifies JWT signatures, issuer, audience,
   expiry, and editor email; a spoofed header cannot authorize publishing.
3. Provision a fine-grained GitHub token scoped only to `CastaliaInstitute/mss`,
   with repository Contents read/write, permitted to update main. Set an expiry
   and rotate it before expiry. Use a real authorized publishing token, not the
   automatic Actions GITHUB_TOKEN: commits from the latter generally do not
   trigger another Actions workflow, so the calendar would not deploy.
4. Add Actions secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and
   `IMPORT_GITHUB_TOKEN`; add repository variables `IMPORT_ACCESS_TEAM_DOMAIN`
   (e.g. `your-team.cloudflareaccess.com`) and `IMPORT_ACCESS_AUD`.
   Never put credentials into public JSON, frontend code, Shortcut URLs, or chat.
5. Manually dispatch the **Link importer** workflow on main. Pushes run tests and
   a dry-run bundle only. The deploy job validates all settings before uploading
   the private GitHub token and deploying. A first secret upload may create an
   inert placeholder Worker before code deployment.
6. Sign in at the importer domain. Test a real page, check the AI draft, add it,
   and confirm that the Pages build succeeds and the addition appears live.
   `/health` proves configuration readiness only, not model/token validity.
7. Run `node scripts/activate.mjs` here to prepare `public/import.json`, then
   publish that configuration through the ordinary MSS workflow. Verify an
   actual iPhone share with the Shortcut. Disable the JSON flag for rollback.

No Cloudflare credentials, Access application, or publishing token were present
when this implementation was prepared. Do not represent the AI workflow as live
until those steps have succeeded.

## Behavior

- A dated outing becomes a tentative, one-off VEVENT. Unknown dates stay blank
  and must be supplied in review. Times require an IANA time zone; absent times
  remain unconfirmed. `X-MSS-ONE-OFF:TRUE` prevents the seasonal normalizer from
  silently making a shared concert recur annually.
- A recipe, film, tradition, or resource can be assigned to an existing holiday.
  It adds a resource link and an agenda step without altering the holiday date.
- The UI displays the destination and editable details and clearly says they
  will be public. Only clicking **Add to MSS** publishes them.
- Same-source/date imports update the same imported event; an existing resource
  URL updates its agenda entry. No duplicate is created by retrying the same
  change. Changing the date intentionally creates another occurrence; it does
  not delete an earlier imported outing.
- GitHub tree/commit operations write only `public/MSS.ics` or
  `public/recipes/agendas.json`. Both the reviewed base revision and a
  fast-forward-only ref update guard against overwriting concurrent work.
- A successful save means the source commit was accepted; Pages publication can
  still fail. The UI says **publishing**, not **live**. Check Actions if an
  addition does not appear. The token and Access restrictions stay server-side.

## Source handling and limits

The URL must be public HTTPS without user/password or a non-default port.
Literal/internal hosts, private DNS answers, and redirects to those targets are
rejected. DNS is checked before each fetch; the Cloudflare runtime's network
isolation remains relevant to DNS rebinding. No internal network bindings are
provided. Pages are limited to 600 KB, three redirects, and bounded read times.
Script/style markup is removed; bounded JSON-LD is retained as source data.

Source text and user notes are untrusted data in the model prompt. There are no
model tools, secret context, or model-triggered network/publish calls. Every
proposed field is validated again before saving, and every write requires the
signed editor identity. The human review is necessary because extraction can
still misunderstand a source or match the wrong holiday. Blocked/dynamic pages
can be supplemented with pasted text rather than bypassing a site's controls.

The receiving page strips incoming query strings from browser history and does
not cache shared-query navigations in the service worker. The Worker disables
request logging and does not store drafts. A source URL does travel in the
navigation to the protected domain and to Cloudflare for page fetching/inference;
do not submit private reset/login links. Published details and links become
public repository/calendar data as stated in the review screen.

## Verification

`npm ci && npm test && npm run check` runs the backend suite and bundles without
deploying. At the repository root, `npm run test:import` covers the mobile receiver,
configuration guard, URL encoding, editing the AI draft, and holiday attachment
with mocked endpoints. Tests do not publish changes, invoke live models, or
claim to exercise the actual iOS share sheet/Shortcut installation.

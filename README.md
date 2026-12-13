# Summerville Fencing Pros — Website

A fast, single-page (anchor-section) static marketing site for **Summerville Fencing Pros**,
built for lead generation in the Summerville / greater Charleston market. Deploys to
**GitHub Pages** on the custom domain **summervillefencingpros.com**.

## What this is (tech choice)

Hand-coded **semantic HTML + one CSS file + a tiny vanilla JS file** — no framework, no build
step, no Node server at runtime. This was chosen over Astro/Tailwind because it deploys to
GitHub Pages by just pushing the files, has no runtime dependencies, and gives the best
Lighthouse score for a one-page site (the target was < 2s on 4G). Every file in this folder
is the file that ships.

```
site/
├── index.html        ← the page (SEO meta, JSON-LD, all sections, lead form)
├── privacy.html      ← privacy policy page (linked from footer + form consent line)
├── styles.css        ← all styles (mobile-first, responsive)
├── main.js           ← mobile nav + form submission (POSTs JSON to your webhook)
├── favicon.svg
├── CNAME             ← custom domain for GitHub Pages (summervillefencingpros.com)
├── robots.txt
├── sitemap.xml
├── images/           ← optimized/compressed stock photos (lazy-loaded)
└── README.md         ← this file
```

---

## ⚙️ Before you deploy — 4 things to drop in

Search the code for these and replace:

1. **Lead relay URL** — in `main.js`, `LEAD_WEBHOOK_URL` is the deployed **lead relay** worker
   URL (see "Lead relay" below), never the Zapier hook URL itself. (Optional: set
   `FORMSPREE_URL` as a fallback.) If both are left blank, the form runs in **demo mode** — it
   shows the success message but sends nothing.
2. **Phone** — set to the call-tracking number **(843) 968-7745** throughout. If it changes,
   search `18439687745` and `(843) 968-7745`. (No email is published on the site by design —
   all contact routes to the phone.)
3. **Photos** — the `images/` folder holds **stock** fence photos (compressed from the project's
   `Stock Photos/`). Replace with real Summerville job photos when available. Keep the same
   filenames to avoid touching the HTML, and update the `alt` text in `index.html` to match.
4. **Privacy policy** — `privacy.html` already contains the finished policy text. No action needed.

---

## Wiring up the form (Zapier Catch Hook)

The form `POST`s these fields (URL-encoded) to the lead relay, which forwards them to Zapier:

```json
{
  "fullName": "...", "phone": "...", "email": "...", "zip": "...",
  "fenceType": "Wood|Vinyl|Chain Link|Aluminum|Other",
  "timeline": "ASAP|1-3 months|Just getting quotes",
  "source": "Form Submission",
  "submittedAt": "ISO-8601", "pageUrl": "..."
}
```

To capture it: create a new Zap → **Webhooks by Zapier → Catch Hook** trigger → put the hook
URL in the relay worker's `ZAPIER_HOOK_URL` **secret** (not in this repo) → add actions to your existing **Google Sheet + Gmail
+ Notion** (Source = "Form Submission"). ⚠️ For the Notion step use **"Create Data Source Item"**
(not "Create Page"), same as the Facebook lead Zap.

## Lead relay (keeps the Zapier webhook out of the code)

The quote form no longer posts straight to Zapier. It posts to **`lead-relay/`**, a small
Cloudflare Worker that holds the Zapier Catch Hook URL as a **secret** and forwards each lead.
Anything a browser posts to is public, so the hook URL must never be in this repo or the site.

The relay also:
- drops bot posts that fill the hidden `company_website` honeypot field,
- only accepts posts from this site's own domain (`ALLOWED_ORIGINS`),
- rejects posts with no phone or email,
- forwards the same field names as before, so the Zap mapping doesn't change.

**Setup (once):**
1. Cloudflare dashboard → Workers & Pages → Create → Worker. Name it as in
   `lead-relay/wrangler.toml`, paste in `lead-relay/worker.js`, deploy.
   (Or from `lead-relay/`: `npx wrangler deploy`.)
2. Worker → Settings → Variables and Secrets:
   - add **Secret** `ZAPIER_HOOK_URL` = the Zapier Catch Hook URL,
   - add **Text** variables `ALLOWED_ORIGINS` (and `THANK_YOU_URL` if set) from `wrangler.toml`.
3. The site posts to the deployed worker's workers.dev URL (set in the JS and form actions).
   That URL is not a secret. If the worker or subdomain is renamed, update it everywhere.

**Secret scanning:** `.github/workflows/secret-scan.yml` runs gitleaks (rules in
`.gitleaks.toml`, including Zapier hook URLs) on every push and pull request. Optional local
check before each commit: `pip install pre-commit && pre-commit install`.

---

## 🚀 Deploy to GitHub Pages

> GitHub repo owner: **JSmitty37**. These commands assume the repo is named
> `summerville-fence-site` — change it if you pick a different name.

### 1. Push the site to GitHub

From **inside this `site/` folder**:

```bash
git init
git add .
git commit -m "Summerville Fencing Pros website — initial launch"
git branch -M main
git remote add origin https://github.com/JSmitty37/summerville-fence-site.git
git push -u origin main
```

(Create the empty repo first at https://github.com/new — no README/gitignore, so it stays empty.)

### 2. Enable GitHub Pages

1. Repo → **Settings** → **Pages**.
2. **Source:** "Deploy from a branch".
3. **Branch:** `main`, **Folder:** `/ (root)` → **Save**.
4. Wait ~1 minute. Your site publishes at `https://JSmitty37.github.io/summerville-fence-site/`.
5. Under **Custom domain**, it should already show `summervillefencingpros.com` (from the `CNAME`
   file). If not, type it in and Save.
6. After DNS resolves (below), check **Enforce HTTPS**.

---

## 🌐 Namecheap DNS setup (apex domain → GitHub Pages)

In **Namecheap → Domain List → Manage (summervillefencingpros.com) → Advanced DNS**, set the
**Host Records** to exactly these (delete any default "parking"/URL-redirect records first):

| Type          | Host | Value                    | TTL       |
|---------------|------|--------------------------|-----------|
| A Record      | @    | `185.199.108.153`        | Automatic |
| A Record      | @    | `185.199.108.109`        | Automatic |
| A Record      | @    | `185.199.108.110`        | Automatic |
| A Record      | @    | `185.199.108.111`        | Automatic |
| CNAME Record  | www  | `JSmitty37.github.io.`   | Automatic |

Notes:
- The four **A records** point the apex (`summervillefencingpros.com`) at GitHub Pages.
- The **CNAME** points `www` → `JSmitty37.github.io` (the trailing dot is fine in Namecheap).
- DNS can take 30 min–24 hrs to propagate. Then flip on **Enforce HTTPS** in GitHub Pages.
- Verify with: `dig summervillefencingpros.com +short` (should list the four GitHub IPs).

---

## Local preview

Any static server works. Two easy options:

```bash
# Python
python -m http.server 8000
# or Node
npx serve .
```

Then open `http://localhost:8000`. (Opening `index.html` directly by double-click also mostly
works, but a server better matches production for the `fetch()` form submit.)

---

## SEO checklist (already built in)

- Descriptive `<title>` + meta description targeting "fence company / installation Summerville SC"
- Single `<h1>`; keyword-rich `<h2>`/`<h3>` (service + location)
- **JSON-LD** `LocalBusiness` (HomeAndConstructionBusiness / GeneralContractor) with
  `areaServed`, `telephone`, and a service catalog
- `sitemap.xml`, `robots.txt`, canonical URL, Open Graph + Twitter cards, SVG favicon
- Semantic HTML5 landmarks, `alt` text on all images, labeled form fields, WCAG-AA contrast
- Lazy-loaded compressed images, preloaded hero, system font (no web-font request), minimal JS

### After launch (do these once live)
- Add the site as a property in **Google Search Console** and submit `sitemap.xml`.
- Create/claim the **Google Business Profile** and keep NAP (name, phone) consistent with the footer.
- Swap stock photos for real job photos and gather real reviews before adding a testimonials section.

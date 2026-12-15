# Muneeb Ur Rehman

A static portfolio with 23 project dossiers, a rotating 3D atlas and four short collections for outreach. The production build needs Node.js 22 and no installed packages. Serve the generated `public/` directory, not the source tree.

## Run locally

Double-click `START-PORTFOLIO.bat` on Windows, or run these commands from the repository.

```sh
node tests/check.mjs
node serve.mjs
```

Open [the portfolio](http://127.0.0.1:4527/). Run `node build.mjs` after changing a source file and refresh. The preview server binds to the local computer only.

## Share

| Reader | Path | What they see |
| --- | --- | --- |
| Hiring team | `/hiring/` | Résumé, technical projects and role inquiries |
| Business owner | `/business/` | Customer operations, automation and a project inquiry |
| Investors and partners | `/ventures/` | GuideLens demo, repository and proposed pilot |
| Educators | `/education/` | University software and applied AI training |
| Technical reviewers | `/atlas/` | Project planets and searchable file maps |

## Update content

- `src/ui.mjs` holds the name, contact and profile links. Set `SITE_URL` to the full production origin when changing domains. It defaults to `https://muneebs-portfolio-alpha.vercel.app`.
- `src/catalog.json` holds project IDs, URL slugs, status, stack and graph totals. `src/stories.mjs` contains the short titles, summaries, problems, designs, outcomes and four-step flows.
- `src/briefs.mjs` selects the outreach projects. `src/pages.mjs` contains page templates, experience and answers. Edit the copy there, then rebuild.
- `static/assets/mockups/` contains illustrative product views. Replace them with approved screenshots when available. Keep customer and student data private.
- `static/maps/` contains compact public graph snapshots from the prior portfolio. Each node has a display path, kind, three coordinates and an indexed node count. An edge references two node indices. These are the file and folder views of larger dependency graphs. The student portal and governance view share a codebase.
- `build.mjs` writes HTML, JSON-LD, canonical URLs, a sitemap, robots rules, `llms.txt`, `llms-full.txt` and `portfolio.json`. Preview builds request no indexing. No ranking or generative search inclusion is guaranteed.
- `tests/media.mjs` regenerates the résumé PDF and 1200 × 630 social image from the profile. Run after changing the domain, résumé or portrait, then commit both files in `static/`.
- `tests/browser.mjs` checks the layouts, filters, assistant, a JavaScript-free index and all file maps. Browser and media tests need Playwright with Chromium, available separately via `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium`. They are independent of the production build.

## Vercel

Use this repository as the project root. `vercel.json` specifies `node build.mjs` and output directory `public`. The default deployment is entirely static. It does not need a database, a provider account or any secrets. The browser assistant searches local portfolio facts and links to sources.

### Optional Groq or Cohere answers

1. Run `npm run enable-chat` once and commit the generated `api/chat.mjs`. This opts the site into one small Vercel Function. If it already exists, update it from `optional/chat.mjs` after reviewing changes.
2. Set **one** server environment variable on Vercel, `GROQ_API_KEY` or `COHERE_API_KEY`. Use `CHAT_MODEL` to select a model enabled on your account. The defaults are `llama-3.3-70b-versatile` on Groq and `command-a-plus-05-2026` on Cohere. Groq takes precedence if both keys exist. Never add secrets to the client, the repository or public build settings.
3. Set a provider spending limit or quota and review Vercel traffic limits before enabling paid models. The included per-instance burst limit is best effort and does not cap costs across instances.
4. Redeploy. The assistant footer changes from local mode to an AI notice. For each question, the function sends the question and public portfolio facts to the provider. No prior transcript is stored on the server. The browser falls back to local answers on timeout or provider error.
5. To return to a fully static deployment, remove `api/chat.mjs` and the provider key, then redeploy.

See the [Groq Chat API](https://console.groq.com/docs/api-reference), [Cohere Chat API](https://docs.cohere.com/reference/chat) and [Vercel Node runtime](https://vercel.com/docs/functions/runtimes/node-js).

Inter is bundled locally under the SIL Open Font License in `static/fonts/OFL.txt`.

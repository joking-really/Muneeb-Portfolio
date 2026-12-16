# Muneeb Ur Rehman · The Systems Atlas

[Open the universe](https://muneebs-portfolio-alpha.vercel.app/) · [Browse projects](https://muneebs-portfolio-alpha.vercel.app/work/) · [About Muneeb](https://muneebs-portfolio-alpha.vercel.app/about/)

The original particle portrait, identity galaxies, Big Bang, guided reveal and project wormholes share a full-screen WebGL stage. Press `/` or use the magnifying glass to find a project, directory, file or symbol. Drag to orbit, use the wheel or pinch to zoom, and select a star to inspect it. A selected project's address can be shared. [GuideLens](https://muneebs-portfolio-alpha.vercel.app/?project=guidelens) is one example.

## Preview and verify

Use Node 22 or newer. No package installation is required. Run `node serve.mjs` or double-click `START-PORTFOLIO.bat` on Windows. The preview listens at http://127.0.0.1:4537/ by default. Rebuild after source changes.

```sh
node scripts/build.mjs
node scripts/verify.mjs
```

Vercel runs both steps and serves only `dist/`. Verification checks the 30 published pages, internal links, structured data, graph identities, copied assets, module buttons and counts. The PTUT student view shares a repository with the governance system. The 23 views use 22 distinct codebases, with 13,488 indexed nodes and 27,537 dependency links. The original interactive graph files contain 5,150 selectable stars and 10,986 displayed connections across all views.

## Content

- `data/atlas-data.json` and `data/constellations/` hold the original atlas and detailed graph data.
- `work/` contains the eight authored case studies. The build uses the GuideLens layout and `scripts/stories.mjs` to produce the remaining dossiers. Edit sources and run the build to update the published pages.
- `scripts/profile.mjs` contains the contact details, biography and outreach pages. Public link overrides are in `site.config.js`.
- The build generates the sitemap, canonical URLs, structured data, `portfolio.json`, `llms.txt` and `llms-full.txt`. Keep private content out of all published files.

## Optional chat provider

The project index, biography and audience pages answer questions locally by default using the public portfolio. No key or backend is required. To enable model responses, copy `optional/chat.mjs` to `api/chat.mjs` and configure `GROQ_API_KEY` or `COHERE_API_KEY` in the Vercel project before redeploying. Use `CHAT_MODEL` to choose a model available to that account. The optional function sends the question and public context to the provider. Keep credentials in server environment variables and set a provider usage limit. The browser falls back to local answers if the provider is unavailable.

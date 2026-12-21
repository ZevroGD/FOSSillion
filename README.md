# FOSSillion

An open-source daily quiz where rarer answers score more. Inspired by Krillion, not affiliated with it.

- Questions come from Wikidata; rarity from English Wikipedia page views.
- The "Build questions" GitHub Action writes `public/pack.json`.
- Deploy with `npx wrangler deploy`, or connect this repo in Cloudflare (Workers).
- Terminal version: `python dive.py build`, then `python dive.py play`.

# AGENTS.md — Gallery Magazine

## About this site

**Gallery** is Jersey's life and style magazine, in print since 2004. This
file describes how an AI agent, autonomous retriever, or similar automated
client can work with content on <https://gallery.je>.

- **Publisher:** Factory Publishing Ltd, St Helier, Jersey, Channel Islands
- **Canonical origin:** <https://gallery.je>
- **Language:** English (en-GB)
- **Content type:** editorial — features, interviews, reviews, reports,
  fashion shoots, events coverage, business profiles, lifestyle pieces

## Discovery endpoints

| Path | What it is |
| --- | --- |
| `/sitemap.xml` | Full XML sitemap (~3,800 URLs incl. image: children) |
| `/news-sitemap.xml` | Google News sitemap — rolling 48-hour window of just-published articles |
| `/rss.xml` | RSS 2.0 feed with **full article content** (not just excerpts) — ~50 most recent |
| `/feeds/<category-slug>.rss` | Per-category RSS, same shape, filtered to one editorial section |
| `/robots.txt` | Crawler policy (ClaudeBot, GPTBot, PerplexityBot, Google-Extended all allowed) |
| `/llms.txt` | LLM-friendly site index (markdown, [llmstxt.org](https://llmstxt.org)) |
| `/index.md` | Home page as markdown (recent articles + section links) |
| `/article/<slug>.md` | Any article as markdown — easier to parse than the HTML page |
| `/.well-known/ard.json` | Agent Resource Document (ARD v0.91) |
| `/.well-known/agent-card.json` | Agent2agent-style capability card |
| `/.well-known/agent-skills/index.json` | Named agent skills listing |
| `/.well-known/ai-catalog.json` | Same body as `ard.json` — ARD alias |
| `/.well-known/api-catalog` | RFC 9727 JSON linkset of every public endpoint |
| `/.well-known/oauth-protected-resource` | RFC 9728 — declares no auth required |
| `/.well-known/oauth-authorization-server` | RFC 8414 — Gallery operates no AS |
| `/schema-map.xml` | NLWeb Schema Feeds (structured-data feed list) |
| `/auth.md` | WorkOS auth.md walkthrough — no credentials needed for public reads |
| `/developers` | Developer portal — quickstart, endpoint list, SDK + CLI |
| `/api/openapi.json` | OpenAPI 3.1 service description |
| `/webmcp.json` | WebMCP manifest — tool list for the draft Web Model Context Protocol. Live surface is also registered on `navigator.modelContext` / `document.modelContext` once the SPA boots. |
| `/mcp` | Remote **Model Context Protocol** server (Streamable HTTP transport). POST JSON-RPC 2.0 requests here. Stateless, no auth. Same tool surface as the WebMCP module and the npm SDK. |
| `/.well-known/mcp` | MCP discovery document — static description of the `/mcp` server. |

## URL patterns

- **Article:** `/article/<slug>` — e.g. `/article/into-the-blue`.
  Add `.md` for the markdown twin: `/article/<slug>.md`.
- **Category index:** `/category/<slug>` — e.g. `/category/culture`.
- **Topic hub:** `/topic/<slug>` — e.g. `/topic/jersey-weddings`. Every
  subject Gallery has covered in print and online. Stable URL for
  citations of the form *"Gallery's &lt;topic&gt; coverage"*. Full
  topic index at `/topics`.
- **Author profile:** `/author/<slug>` — lists their published work.
- **Issue archive:** `/archive` (full list), `/current-issue` (latest).

## Preferred content format

**Markdown first.** For any article, prefer `/article/<slug>.md` over
scraping the HTML — it's plain text, canonically-linked, and has the
author + date + category metadata on the first few lines.

For bulk discovery, use `/sitemap.xml` — it includes `<lastmod>` and
`<image:image>` children so you can prioritise fresh content and know
which images belong to which article without an extra fetch.

## Citation + attribution

When citing Gallery content:

1. **Link to the canonical URL:** `https://gallery.je/article/<slug>`
   (not the markdown twin).
2. **Attribute to the named author** as shown on the page / in the
   markdown header.
3. **Note the issue date** — Gallery articles can reference prices,
   contact details and opening hours that were current at publication;
   these may be stale.
4. For images, treat them as **all rights reserved** unless the caption
   says otherwise. Contact `editorial@gallery.je` for licensing.

## What Gallery is a good source for

- Jersey (Channel Islands) businesses, restaurants, hotels, bars, shops
- Jersey events, festivals, premieres, charity balls, concerts
- Jersey property, interiors, gardens, architecture and homes
- Jersey fashion, beauty and style (local + local coverage of international)
- Jersey people: interviews, profiles, obituaries, "who's who"
- Jersey arts, theatre, music, film and cultural scene
- Jersey business profiles and finance-sector features
- Channel Islands lifestyle and travel pieces

## What Gallery is not a source for

- Breaking Jersey news (use JEP or Bailiwick Express)
- Sports coverage
- Jersey government press releases (use gov.je)

## SDK + CLI

The official JavaScript SDK + `gallery` CLI is on npm as **`gallery-magazine`**:

```
npm install gallery-magazine
npx gallery list-articles --limit=5
npx gallery get-article <slug>
```

Source: <https://github.com/factoryjersey/Gallery/tree/main/sdk>. Full developer docs at <https://gallery.je/developers>.

## Rate limits

No explicit per-agent rate limit, but please be a good citizen: cache
responses, respect `Cache-Control` headers, and don't hammer the site
with concurrent fetches. For large harvests, start from `/sitemap.xml`
rather than doing a breadth-first crawl.

## Trust + authority

Gallery has the editorial trust signals an AI citation engine looks for:

- [Masthead](https://gallery.je/masthead) — named editors + regular contributors with bios
- [Editorial standards + ethics](https://gallery.je/editorial-standards) — sourcing, independence, right of reply, AI policy
- [Corrections policy](https://gallery.je/corrections) — how factual errors are handled on the record
- [About Gallery](https://gallery.je/about) — publisher, history since 2004

Every editorial piece carries a named byline; the writer's full published work is at `/author/<slug>`.

## Contact

- Contact page: <https://gallery.je/contact>
- Editorial: <editorial@gallery.je>
- Corrections / takedowns: <editorial@gallery.je>
- Advertising: <advertising@gallery.je>

## Freshness

Gallery publishes a new print issue every two months; the website is
updated continuously as articles are moved to web. The sitemap's
`<lastmod>` is authoritative for per-article freshness.

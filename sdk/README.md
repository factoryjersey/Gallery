# gallery-magazine

Official JavaScript SDK and CLI for the **Gallery Magazine** public API
(<https://gallery.je>) — Jersey's life and style magazine, in print since 2004.

The API is read-only, requires no authentication, and covers every published
article, author, category, topic and print issue. Under the hood this package
is a thin typed wrapper around the public JSON endpoints documented at
<https://gallery.je/developers> and the OpenAPI spec at
<https://gallery.je/api/openapi.json>.

## Install

```bash
npm install gallery-magazine
```

Node 18+ for the built-in `fetch`. For older runtimes, pass a `fetch` in the
client options.

## SDK

```ts
import { GalleryClient } from "gallery-magazine";

const gallery = new GalleryClient();

const { articles } = await gallery.listArticles({ limit: 10 });
for (const a of articles) {
  console.log(`${a.publishedAt?.slice(0, 10)} — ${a.title}`);
}

const article = await gallery.getArticle("into-the-blue");
console.log(article.title, article.author);

const { topics } = await gallery.listTopics();
```

### Methods

- `listArticles({ limit?, offset?, status?, categoryId? })`
- `listFeaturedArticles()`
- `getArticle(slug)`
- `listCategories()`
- `listTopics()`
- `getTopic(slug)`
- `listAuthors()`
- `listAuthorDirectory()`
- `getAuthor(slug)`
- `getSitemap()`

### Options

```ts
new GalleryClient({
  baseUrl: "https://gallery.je",   // defaults to production
  fetch: customFetch,              // optional; defaults to global fetch
  headers: { "User-Agent": "…" },  // merged with defaults
});
```

Errors on non-2xx responses throw `GalleryApiError` (`status`, `body`, `message`).

## CLI

The same package installs a `gallery` binary.

```bash
npx gallery list-articles --limit=5
npx gallery get-article into-the-blue
npx gallery list-topics
npx gallery get-topic jersey-weddings | jq '.articles[].title'
```

Every subcommand prints JSON to stdout; pipe through `jq` for the shape you
want. `gallery help` lists every command.

## Content formats beyond JSON

- **Markdown** — every article has a `.md` twin at `/article/<slug>.md`.
  Agents sending `Accept: text/markdown` or identifying as `Claude-User` /
  `ChatGPT-User` / `PerplexityBot` get markdown by content negotiation.
- **RSS 2.0** — full-content feed at `/rss.xml`; per-category at
  `/feeds/<slug>.rss`.
- **XML sitemap** — `/sitemap.xml` and `/news-sitemap.xml`.

See `/.well-known/api-catalog` and `/.well-known/ard.json` for machine-readable
discovery.

## License

MIT. Content fetched via this SDK is published by Factory Publishing Ltd;
cite with the canonical article URL and attribute to the named author — see
<https://gallery.je/AGENTS.md>.

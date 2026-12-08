// Sitemap generation. Builds XML for search engines (/sitemap.xml) and
// the data shape for the human-readable /sitemap page on the client.

import { db } from "./db";
import { sql } from "drizzle-orm";
import { articles, categories, issues, authors, contributors, tags, articleTags } from "@shared/schema";
import { eq, and, desc, ne, isNotNull } from "drizzle-orm";

export type SitemapArticle = {
  slug: string;
  title: string;
  updatedAt: string;
  /** Featured image URL + any gallery images — fed into
   *  <image:image> entries so Google Images can index them. Absolute
   *  URLs (typically on R2) pass through as-is. */
  images: string[];
};

export type SitemapData = {
  base: string;
  staticPages: { path: string; label: string }[];
  categories: { slug: string; name: string }[];
  articles: SitemapArticle[];
  issues: { number: number; displayLabel: string | null; publishedAt: string | null }[];
  authors: { slug: string }[];
  contributors: { slug: string }[];
  topics: { slug: string; name: string }[];
};

const STATIC_PAGES = [
  { path: "/", label: "Home" },
  { path: "/current-issue", label: "Current Issue" },
  { path: "/archive", label: "Back Issues" },
  { path: "/about", label: "About" },
  { path: "/contact", label: "Contact" },
  { path: "/masthead", label: "Masthead" },
  { path: "/editorial-standards", label: "Editorial Standards" },
  { path: "/corrections", label: "Corrections" },
  { path: "/topics", label: "Topics" },
  { path: "/media-pack", label: "Advertise" },
  { path: "/developers", label: "Developers" },
  { path: "/privacy", label: "Privacy Policy" },
  { path: "/terms", label: "Terms of Service" },
  { path: "/cookies", label: "Cookie Policy" },
  { path: "/sitemap", label: "Sitemap" },
];

export async function getSitemapData(origin: string): Promise<SitemapData> {
  const [articleRows, categoryRows, issueRows, authorRows, contributorRows, topicRows] = await Promise.all([
    db
      .select({
        slug: articles.slug,
        title: articles.title,
        updatedAt: articles.updatedAt,
        featuredImage: articles.featuredImage,
        // galleryImages is JSON; cast to text through drizzle so we
        // can parse it ourselves below (saves having drizzle infer
        // the shape just to re-serialise).
        galleryImages: articles.galleryImages,
      })
      .from(articles)
      // Include every content type that has its own article page —
      // regular articles, photo galleries (events / paparazzi /
      // nightlife), fashion photoshoots. Only skip 'cartoon' because
      // cartoons render inside a dedicated carousel UI rather than
      // standalone pages worth crawling. Previously this filter was
      // contentType = 'article' and silently excluded the entire
      // events + fashion-shoots back-catalogue.
      .where(and(eq(articles.status, "published"), ne(articles.contentType, "cartoon")))
      .orderBy(desc(articles.updatedAt)),
    db
      .select({ slug: categories.slug, name: categories.name })
      .from(categories)
      .orderBy(categories.name),
    db
      .select({
        number: issues.number,
        displayLabel: issues.displayLabel,
        publishedAt: issues.publishedAt,
      })
      .from(issues)
      .where(sql`${issues.publishedAt} <= now()`)
      .orderBy(desc(issues.number)),
    // Authors who have a slug and at least one published article —
    // using the JOIN would be more expensive and the slug check is
    // enough to exclude unused placeholder rows from the sitemap.
    db
      .select({ slug: authors.slug })
      .from(authors)
      .where(isNotNull(authors.slug))
      .orderBy(authors.slug),
    db
      .select({ slug: contributors.slug })
      .from(contributors)
      .where(isNotNull(contributors.slug))
      .orderBy(contributors.slug),
    // Topic hubs — tags with 3+ published articles. Same threshold as
    // /topics so the sitemap matches what the browseable UI shows.
    db.execute<{ slug: string; name: string }>(sql`
      SELECT t.slug, t.name
        FROM tags t
        INNER JOIN article_tags at ON at.tag_id = t.id
        INNER JOIN articles a ON a.id = at.article_id
       WHERE a.status = 'published'
       GROUP BY t.id, t.slug, t.name
      HAVING COUNT(*) >= 3
       ORDER BY t.name
    `),
  ]);

  return {
    base: origin.replace(/\/$/, ""),
    staticPages: STATIC_PAGES,
    categories: categoryRows,
    articles: articleRows.map((a) => {
      const gallery = Array.isArray(a.galleryImages)
        ? (a.galleryImages as Array<{ url?: string }>)
          .map((g) => g?.url)
          .filter((u): u is string => typeof u === "string" && u.length > 0)
        : [];
      // Featured image + gallery images, de-duped. First-of-list goes
      // to Google first; keep featured at the head.
      const images: string[] = [];
      if (a.featuredImage) images.push(a.featuredImage);
      for (const g of gallery) if (!images.includes(g)) images.push(g);
      return {
        slug: a.slug,
        title: a.title,
        updatedAt: (a.updatedAt as Date).toISOString(),
        images,
      };
    }),
    issues: issueRows.map((i) => ({
      number: i.number,
      displayLabel: i.displayLabel,
      publishedAt: i.publishedAt ? (i.publishedAt as Date).toISOString() : null,
    })),
    authors: authorRows.map((a) => ({ slug: a.slug as string })),
    contributors: contributorRows.map((c) => ({ slug: c.slug as string })),
    topics: (topicRows.rows as Array<{ slug: string; name: string }>).map((t) => ({
      slug: t.slug,
      name: t.name,
    })),
  };
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Google News sitemap. Different schema from the regular one and
 * strict rules: only articles published in the last 48 hours
 * (Google will reject or ignore older entries); the news:publication
 * block names the publisher + language; news:title is the headline;
 * news:publication_date is the article's publishedAt. Each entry
 * stays in the news sitemap exactly 2 days, then rolls off.
 *
 * Google + Bing + the newer ChatGPT / Perplexity news crawls all
 * pick this up as a "this is a news publisher" signal, which is
 * worth more than a bigger sitemap at the citation layer: it flags
 * Gallery as an active primary-reporting source rather than a
 * long-tail content site.
 */
export type NewsSitemapArticle = {
  slug: string;
  title: string;
  publishedAt: string; // ISO
  keywords: string[];
};

export function renderNewsSitemapXml(base: string, articles: NewsSitemapArticle[]): string {
  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"' +
    ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
  );
  for (const a of articles) {
    lines.push("  <url>");
    lines.push(`    <loc>${escapeXml(base + "/article/" + a.slug)}</loc>`);
    lines.push("    <news:news>");
    lines.push(
      "      <news:publication>" +
      "<news:name>Gallery</news:name>" +
      "<news:language>en</news:language>" +
      "</news:publication>",
    );
    lines.push(`      <news:publication_date>${a.publishedAt}</news:publication_date>`);
    lines.push(`      <news:title>${escapeXml(a.title)}</news:title>`);
    if (a.keywords.length) {
      lines.push(`      <news:keywords>${escapeXml(a.keywords.join(", "))}</news:keywords>`);
    }
    lines.push("    </news:news>");
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return lines.join("\n");
}

export function renderSitemapXml(data: SitemapData): string {
  const now = new Date().toISOString();

  // Plain URL entry (no images). Used for statics, categories,
  // author / contributor profile pages, and issue deep links.
  const url = (loc: string, lastmod?: string, changefreq?: string, priority?: string) => {
    const parts = [`<loc>${escapeXml(data.base + loc)}</loc>`];
    if (lastmod) parts.push(`<lastmod>${lastmod.slice(0, 10)}</lastmod>`);
    if (changefreq) parts.push(`<changefreq>${changefreq}</changefreq>`);
    if (priority) parts.push(`<priority>${priority}</priority>`);
    return `  <url>${parts.join("")}</url>`;
  };

  // Article URL entry with embedded <image:image> children. Google
  // Images uses these to discover + rank images independent of the
  // page crawl. Only absolute http(s) URLs are emitted — Elementor-era
  // WordPress content sometimes carries relative paths like
  // "foo-web-resources/image/bar.jpg" that would fail sitemap validation.
  const articleUrl = (a: SitemapArticle) => {
    const parts = [
      `<loc>${escapeXml(data.base + "/article/" + a.slug)}</loc>`,
      `<lastmod>${a.updatedAt.slice(0, 10)}</lastmod>`,
      `<changefreq>monthly</changefreq>`,
      `<priority>0.8</priority>`,
    ];
    // Cap at 1000 images per URL (Google's limit). In practice no
    // Gallery article has more than ~60, so this is just defensive.
    for (const img of a.images.slice(0, 1000)) {
      if (!/^https?:\/\//i.test(img)) continue;
      parts.push(`<image:image><image:loc>${escapeXml(img)}</image:loc></image:image>`);
    }
    return `  <url>${parts.join("")}</url>`;
  };

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  // image: namespace is required for the <image:image> children below;
  // Google ignores the extension when a sitemap lacks it so declaring
  // doesn't hurt even when an entry omits the children.
  lines.push(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"' +
    ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  );

  // Statics
  for (const p of data.staticPages) {
    const priority = p.path === "/" ? "1.0" : "0.6";
    lines.push(url(p.path, now, "weekly", priority));
  }
  // Categories
  for (const c of data.categories) {
    lines.push(url(`/category/${c.slug}`, now, "weekly", "0.7"));
  }
  // Articles — with embedded image entries
  for (const a of data.articles) {
    lines.push(articleUrl(a));
  }
  // Issue archive entries — current-issue with deep link
  for (const i of data.issues) {
    lines.push(
      url(
        `/current-issue?issue=${i.number}`,
        i.publishedAt ?? undefined,
        "monthly",
        "0.5",
      ),
    );
  }
  // Author + contributor profile pages. Lower priority than articles
  // because they're hub pages, not destination content. updatedAt
  // not available without an extra query per row; lastmod omitted.
  for (const au of data.authors) {
    lines.push(url(`/author/${au.slug}`, undefined, "monthly", "0.4"));
  }
  for (const co of data.contributors) {
    lines.push(url(`/contributor/${co.slug}`, undefined, "monthly", "0.4"));
  }
  // Topic hubs — stable URLs an LLM can cite as "Gallery's <topic>
  // coverage". Higher priority than author/contributor profiles
  // because they package the archive rather than describing a person.
  for (const t of data.topics) {
    lines.push(url(`/topic/${t.slug}`, undefined, "weekly", "0.6"));
  }

  lines.push("</urlset>");
  return lines.join("\n");
}

export function renderRobotsTxt(origin: string): string {
  const base = origin.replace(/\/$/, "");
  // The read API (/api/articles/*, /api/categories, /api/authors, …) is
  // what the React SPA calls client-side to render every article page.
  // When robots.txt disallows /api/, Googlebot's render engine refuses
  // those fetches, React's useQuery sees an error, the Article
  // component renders its "Article Not Found" fallback state — and
  // Google marks every article page as Soft 404. Confirmed via Search
  // Console URL Inspection → Live Test → Screenshot on 2026-12-07.
  // Fix: only disallow the admin surface; the rest of /api/ is public,
  // read-only, documented at /openapi.json, and needed for rendering.
  return [
    "# Gallery — Jersey's life & style magazine",
    "# https://gallery.je",
    "",
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/admin/",
    "",
    "# Be explicit for the big AI crawlers that Gallery content is",
    "# fair to read + cite. They each still respect their own opt-outs",
    "# in their own dashboards; this is informational.",
    ...[
      // Training / ingestion crawlers
      "GPTBot",              // OpenAI — training
      "Google-Extended",     // Google — Gemini/Vertex training
      "ClaudeBot",           // Anthropic — training
      "anthropic-ai",        // Anthropic — legacy name, still seen
      "Applebot-Extended",   // Apple Intelligence — training
      "CCBot",               // Common Crawl — feeds many AI datasets
      "Bytespider",          // ByteDance — Doubao, Kimi, TikTok AI
      "Amazonbot",           // Amazon — Alexa/Q Business
      "cohere-ai",           // Cohere
      "meta-externalagent",  // Meta AI
      // Search / retrieval crawlers (user-triggered answers)
      "PerplexityBot",       // Perplexity search/answers
      "OAI-SearchBot",       // OpenAI SearchGPT / ChatGPT search
      "ChatGPT-User",        // ChatGPT fetching a URL on user request
      "Claude-User",         // Claude fetching a URL on user request
      "DuckAssistBot",       // DuckDuckGo AI answers
      "MistralAI-User",      // Mistral Le Chat
    ].flatMap((ua) => [
      `User-agent: ${ua}`,
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /api/admin/",
      "",
    ]),
    `Sitemap: ${base}/sitemap.xml`,
    `Sitemap: ${base}/news-sitemap.xml`,
    // NLWeb Schema Feeds: points agents at the structured-data feeds
    // (JSONL/RSS) we publish so they can pull entity data over an open
    // protocol instead of scraping HTML.
    `Schemamap: ${base}/schema-map.xml`,
    "",
    "# RSS (full-content feed, polled by news ingestors + LLM retrievers)",
    `# ${base}/rss.xml`,
    "# LLM-friendly index (llmstxt.org convention)",
    `# ${base}/llms.txt`,
    "# Agent card:",
    `# ${base}/.well-known/agent-card.json`,
    "# Agent resource document:",
    `# ${base}/.well-known/ard.json`,
    "# Agent guidance:",
    `# ${base}/AGENTS.md`,
    "",
  ].join("\n");
}

// Schema Feeds XML — lists the structured-data feeds this site
// publishes. Points at the full-content RSS (NewsArticle entities), the
// XML sitemap (image: children = ImageObject), and the ARD catalog.
// Uses sitemap <urlset> root per the Schema Feeds spec, with the feed
// metadata under a sub-namespace so scanners that validate against the
// sitemap schema still accept the file.
export function renderSchemaMapXml(origin: string): string {
  const base = origin.replace(/\/$/, "");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:sf="http://schema.org/schemas/schemafeed/0.1">',
    `  <url>`,
    `    <loc>${base}/rss.xml</loc>`,
    `    <sf:contentType>structuredData/rss</sf:contentType>`,
    `    <sf:entity>NewsArticle</sf:entity>`,
    `    <sf:description>Full-content RSS of recent Gallery articles.</sf:description>`,
    `  </url>`,
    `  <url>`,
    `    <loc>${base}/sitemap.xml</loc>`,
    `    <sf:contentType>structuredData/schema.org</sf:contentType>`,
    `    <sf:entity>WebPage</sf:entity>`,
    `    <sf:description>XML sitemap with image: children.</sf:description>`,
    `  </url>`,
    `  <url>`,
    `    <loc>${base}/news-sitemap.xml</loc>`,
    `    <sf:contentType>structuredData/schema.org</sf:contentType>`,
    `    <sf:entity>NewsArticle</sf:entity>`,
    `    <sf:description>Google News sitemap — 48-hour rolling window.</sf:description>`,
    `  </url>`,
    `  <url>`,
    `    <loc>${base}/.well-known/ard.json</loc>`,
    `    <sf:contentType>structuredData/schema.org</sf:contentType>`,
    `    <sf:entity>Dataset</sf:entity>`,
    `    <sf:description>Agent Resource Document (ARD v0.91) — entity catalog.</sf:description>`,
    `  </url>`,
    '</urlset>',
  ].join("\n");
}

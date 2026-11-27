// Server-side meta + JSON-LD injection for SEO / GEO (LLM search)
// discoverability.
//
// Problem: this is a Vite SPA, so without server rendering every URL
// ships the same generic index.html shell. Googlebot runs JS and
// eventually sees the per-route meta tags set by `useDocumentMeta`,
// but every other crawler we care about does not:
//   - Bingbot (JS support is inconsistent / lagged)
//   - ChatGPT's crawler, ClaudeBot, PerplexityBot, DuckDuckBot — all
//     fetch static HTML. They see "Gallery — Jersey's life & style
//     magazine" for every article.
//
// Solution: a minimal piece of middleware that intercepts the handful
// of routes with per-URL meta (/article/:slug today; extendable to
// /category/:slug, /author/:slug, etc. later), loads the article
// from the DB, and injects:
//   - A real <title> + <meta name="description">
//   - Open Graph + Twitter card tags (og:title, og:image, etc.)
//   - A <link rel="canonical"> to the current URL
//   - A <script type="application/ld+json"> NewsArticle schema
//
// Dev mode still feeds the result through Vite's transformIndexHtml
// so HMR + module rewriting keep working on top of the injection.

import type { Express, Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import type { ViteDevServer } from "vite";
import { storage } from "./storage";
import type { ArticleWithDetails } from "@shared/schema";

const SITE_NAME = "Gallery";
const SITE_URL_DEFAULT = "https://gallery.je";
const DESC_LIMIT = 220;

// ---------- small HTML / JSON escaping helpers ----------

/** HTML-attribute-safe string. */
function attr(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** JSON-string-safe serialisation for embedding inside a <script> tag.
 *  Escapes `</` so no closing `</script>` can appear inside — the
 *  only escape XHTML-style script embeds actually need for JSON-LD. */
function jsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/<\/(script|style)/gi, "<\\/$1");
}

/** Trim + collapse whitespace, optionally cap length at a word boundary. */
function trimDesc(s: string | null | undefined, max = DESC_LIMIT): string {
  if (!s) return "";
  const clean = String(s).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

/** Strip HTML tags from a string (used when excerpt is missing and we
 *  fall back to pulling from body content). */
function stripHtml(html: string): string {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/gi, " ");
}

/** Pick the request's origin (scheme + host) for building absolute URLs.
 *  Honours X-Forwarded-Proto so Railway's HTTPS termination works. */
function originOf(req: Request): string {
  const proto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
  const host = req.get("host") || "gallery.je";
  return `${proto}://${host}`;
}

// ---------- per-page meta blocks ----------

export interface SiteOrigin {
  origin: string;
  path: string;
}

/** Build the <head> fragment for an article page — overrides the
 *  defaults in index.html with article-specific values and appends a
 *  NewsArticle JSON-LD block. */
function buildArticleMeta(article: ArticleWithDetails, { origin, path }: SiteOrigin): string {
  const url = `${origin}${path}`;
  const title = article.title;
  const titleWithSite = /gallery/i.test(title) ? title : `${title} — ${SITE_NAME}`;
  const rawDesc = article.excerpt && article.excerpt.trim()
    ? article.excerpt
    : stripHtml(article.content || "");
  const description = trimDesc(rawDesc);
  const image = article.featuredImage || article.splashImage || "";
  const published = article.publishedAt ? new Date(article.publishedAt as any).toISOString() : null;
  const updated = article.updatedAt ? new Date(article.updatedAt as any).toISOString() : null;
  const section = article.category?.name || "";
  const authorName = article.author?.name || "";
  const authorSlug = article.author?.slug || "";

  const tags: string[] = [];
  tags.push(`<title>${attr(titleWithSite)}</title>`);
  if (description) {
    tags.push(`<meta name="description" content="${attr(description)}" data-ssr="1">`);
  }
  tags.push(`<link rel="canonical" href="${attr(url)}" data-ssr="1">`);

  // Open Graph
  tags.push(`<meta property="og:type" content="article" data-ssr="1">`);
  tags.push(`<meta property="og:site_name" content="${attr(SITE_NAME)}" data-ssr="1">`);
  tags.push(`<meta property="og:title" content="${attr(titleWithSite)}" data-ssr="1">`);
  if (description) tags.push(`<meta property="og:description" content="${attr(description)}" data-ssr="1">`);
  tags.push(`<meta property="og:url" content="${attr(url)}" data-ssr="1">`);
  tags.push(`<meta property="og:locale" content="en_GB" data-ssr="1">`);
  if (image) tags.push(`<meta property="og:image" content="${attr(image)}" data-ssr="1">`);
  if (published) tags.push(`<meta property="article:published_time" content="${attr(published)}" data-ssr="1">`);
  if (updated) tags.push(`<meta property="article:modified_time" content="${attr(updated)}" data-ssr="1">`);
  if (authorName) tags.push(`<meta property="article:author" content="${attr(authorName)}" data-ssr="1">`);
  if (section) tags.push(`<meta property="article:section" content="${attr(section)}" data-ssr="1">`);
  for (const t of article.tags || []) {
    if (t && t.name) tags.push(`<meta property="article:tag" content="${attr(t.name)}" data-ssr="1">`);
  }

  // Twitter card
  tags.push(`<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" data-ssr="1">`);
  tags.push(`<meta name="twitter:title" content="${attr(titleWithSite)}" data-ssr="1">`);
  if (description) tags.push(`<meta name="twitter:description" content="${attr(description)}" data-ssr="1">`);
  if (image) tags.push(`<meta name="twitter:image" content="${attr(image)}" data-ssr="1">`);

  // JSON-LD NewsArticle. Keep it minimal-but-correct; Google's rich-
  // results tool is strict about required fields (headline, image,
  // datePublished, author, publisher).
  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "headline": title,
    "description": description || undefined,
    "mainEntityOfPage": { "@type": "WebPage", "@id": url },
    "url": url,
    "publisher": {
      "@type": "Organization",
      "name": SITE_NAME,
      "url": origin,
      "logo": { "@type": "ImageObject", "url": `${origin}/gallery-logo.png` },
    },
  };
  if (image) jsonLd.image = [image];
  if (published) jsonLd.datePublished = published;
  if (updated) jsonLd.dateModified = updated;
  if (authorName) {
    jsonLd.author = authorSlug
      ? { "@type": "Person", "name": authorName, "url": `${origin}/author/${authorSlug}` }
      : { "@type": "Person", "name": authorName };
  }
  if (section) jsonLd.articleSection = section;
  const tagNames = (article.tags || []).map((t) => t?.name).filter(Boolean);
  if (tagNames.length) jsonLd.keywords = tagNames.join(", ");

  tags.push(
    `<script type="application/ld+json" data-ssr="1">${jsonForScript(jsonLd)}</script>`,
  );

  return tags.join("\n    ");
}

/** Build the site-wide Organization + WebSite schema block that applies
 *  to the home page (and any route that doesn't get per-page JSON-LD).
 *  Rendered once on the home injection; browser DOM walkers / LLM
 *  crawlers treat multiple JSON-LD blocks as additive. */
function buildSiteWideJsonLd(origin: string): string {
  const org = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "name": SITE_NAME,
    "alternateName": "Gallery Magazine",
    "url": origin,
    "logo": { "@type": "ImageObject", "url": `${origin}/gallery-logo.png` },
    "description":
      "Jersey's life and style magazine — in print since 2004. Features, fashion, culture, events, paparazzi and business from the Channel Islands.",
    "foundingDate": "2004",
    "areaServed": { "@type": "AdministrativeArea", "name": "Jersey, Channel Islands" },
  };
  const site = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": SITE_NAME,
    "url": origin,
    "publisher": { "@type": "Organization", "name": SITE_NAME },
  };
  return [
    `<script type="application/ld+json" data-ssr="1">${jsonForScript(org)}</script>`,
    `<script type="application/ld+json" data-ssr="1">${jsonForScript(site)}</script>`,
  ].join("\n    ");
}

// ---------- template load + injection ----------

/** Replace the default <title> and strip the default <meta name="description">
 *  so our per-page ones don't double-up, then inject the new block
 *  right before </head>. Comment-anchored so a future edit to
 *  index.html doesn't accidentally wipe it. */
function injectIntoHtml(template: string, metaBlock: string): string {
  let html = template;
  // Drop the static shell's <title> — ours replaces it.
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/i, "");
  // Drop the default meta description to avoid two conflicting values.
  html = html.replace(
    /<meta\s+name=["']description["'][^>]*>\s*/i,
    "",
  );
  // Inject just before </head>.
  const injection = `<!-- ssr:seo-start -->\n    ${metaBlock}\n    <!-- ssr:seo-end -->\n  `;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, injection + "</head>");
  } else {
    // No </head>? Extremely unlikely but fall back to prepending to <body>.
    html = html.replace(/<body/i, injection + "<body");
  }
  return html;
}

/** Resolve the HTML template based on mode. Dev reads the live
 *  client/index.html so edits are picked up on refresh; prod reads
 *  the built artifact from dist/public (where express.static
 *  already points). */
async function loadTemplate(mode: "dev" | "prod"): Promise<string> {
  if (mode === "dev") {
    const p = path.resolve(import.meta.dirname, "..", "client", "index.html");
    return fs.promises.readFile(p, "utf-8");
  }
  const p = path.resolve(import.meta.dirname, "public", "index.html");
  return fs.promises.readFile(p, "utf-8");
}

// ---------- routes ----------

interface SeoRouterOptions {
  mode: "dev" | "prod";
  /** The Vite dev server, present only in dev mode — needed so
   *  transformIndexHtml runs and HMR / module rewriting still work
   *  on top of our injection. */
  vite?: ViteDevServer;
}

/** Register SEO-rewriting handlers on `app`. Must be called BEFORE
 *  Vite's catch-all / express.static so our handlers get first dibs
 *  on the matching paths. */
export function registerSeoRoutes(app: Express, opts: SeoRouterOptions): void {
  const { mode, vite } = opts;

  async function sendHtml(req: Request, res: Response, metaBlock: string): Promise<void> {
    let template = await loadTemplate(mode);
    template = injectIntoHtml(template, metaBlock);
    if (mode === "dev" && vite) {
      template = await vite.transformIndexHtml(req.originalUrl, template);
    }
    res.status(200).setHeader("Content-Type", "text/html").end(template);
  }

  // Home: inject Organization + WebSite JSON-LD so the site identity
  // is discoverable regardless of which page a crawler lands on.
  app.get("/", async (req, res, next) => {
    try {
      const origin = originOf(req);
      await sendHtml(req, res, buildSiteWideJsonLd(origin));
    } catch (err) {
      next(err);
    }
  });

  // Article pages. Only emit injected meta for PUBLISHED articles —
  // drafts shouldn't be advertised to crawlers / LLMs. For unpublished
  // or missing slugs, fall through to the SPA so it can render whatever
  // state is appropriate client-side.
  app.get("/article/:slug", async (req, res, next) => {
    try {
      const slug = req.params.slug;
      if (!slug) return next();
      const article = await storage.getArticleBySlug(slug);
      if (!article || article.status !== "published") return next();
      const origin = originOf(req);
      const meta = buildArticleMeta(article, { origin, path: req.originalUrl.split("?")[0] });
      await sendHtml(req, res, meta);
    } catch (err) {
      // If the SEO path fails for any reason, don't block the request —
      // just let Vite / serveStatic serve the unmodified shell. Log so
      // we spot persistent failures.
      console.error(`[seo-ssr] /article/${req.params.slug} failed: ${(err as any)?.message || err}`);
      next();
    }
  });
}

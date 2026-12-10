// Server-side meta + JSON-LD + body-content injection for SEO / GEO
// (LLM search) / AI-agent discoverability.
//
// Problem: this is a Vite SPA, so without server rendering every URL
// ships the same generic index.html shell. Googlebot runs JS and
// eventually sees the per-route meta tags set by `useDocumentMeta`,
// but every other crawler we care about does not:
//   - Bingbot (JS support is inconsistent / lagged)
//   - ChatGPT's crawler, ClaudeBot, PerplexityBot, DuckDuckBot — all
//     fetch static HTML. They see "Gallery — Jersey's life & style
//     magazine" for every article.
//   - orank / agent-readiness scanners penalise us if the raw HTML
//     body is empty (soft-404 pattern, "content without JavaScript").
//
// This expanded version:
//   - Covers every routed SPA page (home, article, category, author,
//     contributor, authors, contributors, archive, current-issue,
//     about, media-pack, privacy, terms, cookies, sitemap) with
//     per-URL <title> + description + canonical + OG/Twitter +
//     JSON-LD.
//   - Injects real HTML body content into #root so a crawler that
//     doesn't execute JS still sees meaningful text + internal links.
//     React's createRoot().render() replaces the children on mount,
//     so this is only visible to bots + the first ~100ms before
//     React paints.
//   - Returns real HTTP 404s for unknown paths, via a matching
//     registerNotFoundHandler installed AFTER express.static.

import type { Express, Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import type { ViteDevServer } from "vite";
import { storage } from "./storage";
import { db } from "./db";
import {
  articles, authors, contributors, issues, articleContributors,
  categories, articleTags, tags,
} from "@shared/schema";
import { and, eq, desc, sql, isNotNull } from "drizzle-orm";
import type { ArticleWithDetails } from "@shared/schema";

const SITE_NAME = "Gallery";
const SITE_DOMAIN = "gallery.je";
const DEFAULT_LOGO = "/gallery-logo.png";
const DEFAULT_OG_IMAGE = "/gallery-logo.png";
const DESC_LIMIT = 220;
// Brand collage used by the About and Media-Pack hero banners. A real
// editorial image — safe to fall back to for imageless articles where
// we have no better option. Rendering the plain gallery-logo instead
// would attach the same pixel-identical logo as "image" to thousands
// of articles, which Google treats as duplicate/low-quality content.
const FALLBACK_HERO_IMAGE = "/media/gallery-collage.jpg";

// Main product terms the brand should rank for when paired with the
// "Gallery" name. Used for both <meta name="keywords"> on the homepage
// and the schema.org Organization `keywords` field. Keep these terms
// ones we actually realistically compete for on Google.
const HOMEPAGE_KEYWORDS =
  "magazine, Jersey magazine, Channel Islands magazine, lifestyle magazine, Jersey lifestyle, Jersey news";

// ---------- small HTML / JSON escaping helpers ----------

/** HTML-attribute-safe string. */
function attr(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** HTML-text-safe string (for body content). */
function esc(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** JSON-string-safe serialisation for embedding inside a <script> tag.
 *  Escapes `</` so no closing `</script>` can appear inside — the
 *  only escape XHTML-style script embeds actually need for JSON-LD. */
function jsonForScript(obj: unknown): string {
  return JSON.stringify(obj).replace(/<\/(script|style)/gi, "<\\/$1");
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
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
}

/** Pick the request's origin (scheme + host) for building absolute URLs.
 *  Honours X-Forwarded-Proto so Railway's HTTPS termination works. */
function originOf(req: Request): string {
  const proto = (req.get("x-forwarded-proto") || req.protocol || "https").split(",")[0].trim();
  const host = req.get("host") || SITE_DOMAIN;
  return `${proto}://${host}`;
}

// ---------- metadata type ----------

export interface RouteMeta {
  title: string;
  description: string;
  canonical?: string;
  image?: string;
  jsonLd?: object | object[];
  bodyHtml?: string;
  status?: number;
  type?: "article" | "website";
  publishedAt?: string;
  updatedAt?: string;
  authorName?: string;
  authorSlug?: string;
  section?: string;
  sectionSlug?: string;
  tags?: string[];
  mdAlternate?: string; // URL of the markdown twin, when available
  /** Comma-separated keyword string. Rendered as <meta name="keywords">.
   *  Ora's brand-discoverability check reads this to synthesize
   *  "<brand> + <product term>" Google queries; declaring any main
   *  product terms here is what makes the brand name check pass. */
  keywords?: string;
  /** Skip the site-wide header + footer nav chrome. Only true for
   *  admin pages, which are noindex anyway. */
  skipChrome?: boolean;
}

// ---------- site-wide SSR nav chrome ----------
//
// Googlebot and most AI crawlers discover URLs by following `<a href>`
// in the raw HTML they first receive. Without a real HTML header +
// footer linking every category / topic / author hub, a small-authority
// domain's crawl budget stops at the handful of article links on the
// homepage and never finds the 3,900+ articles in sitemap.xml. This
// block builds that nav once (cached) and is wrapped around every
// SSR'd page body in sendHtml below.

const PRIMARY_SLUGS = ["people", "fashion", "appetite-1", "culture", "travel-1", "interiors", "business", "events"];

type NavCategory = { name: string; slug: string };

let navCache: { builtAt: number; primary: NavCategory[]; secondary: NavCategory[] } | null = null;
const NAV_TTL_MS = 5 * 60 * 1000;

async function getNavCategories(): Promise<{ primary: NavCategory[]; secondary: NavCategory[] }> {
  if (navCache && Date.now() - navCache.builtAt < NAV_TTL_MS) {
    return { primary: navCache.primary, secondary: navCache.secondary };
  }
  try {
    const all = await storage.getAllCategories();
    const live: NavCategory[] = (all || [])
      .filter((c: any) => c && c.slug && c.name)
      .map((c: any) => ({ name: c.name, slug: c.slug }));
    const primary = PRIMARY_SLUGS
      .map((slug) => live.find((c) => c.slug === slug))
      .filter((c): c is NavCategory => !!c);
    const secondary = live
      .filter((c) => !PRIMARY_SLUGS.includes(c.slug))
      .sort((a, b) => a.name.localeCompare(b.name));
    navCache = { builtAt: Date.now(), primary, secondary };
    return { primary, secondary };
  } catch (err) {
    console.error(`[seo-ssr] nav category fetch failed: ${(err as any)?.message || err}`);
    return { primary: [], secondary: [] };
  }
}

async function buildSiteChrome(): Promise<{ header: string; footer: string }> {
  const { primary, secondary } = await getNavCategories();

  const primaryLinks = primary
    .map((c) => `<li><a href="/category/${esc(c.slug)}">${esc(c.name)}</a></li>`)
    .join("");
  const secondaryLinks = secondary
    .map((c) => `<li><a href="/category/${esc(c.slug)}">${esc(c.name)}</a></li>`)
    .join("");

  const header =
    `<header data-ssr-chrome="1" style="border-bottom:1px solid #ddd;padding:16px 20px;margin-bottom:24px">` +
    `<p style="margin:0 0 8px"><a href="/" style="font-family:Georgia,serif;font-weight:bold;text-decoration:none;color:#111">Gallery — Jersey's life &amp; style magazine</a></p>` +
    `<nav aria-label="Primary">` +
    `<ul style="list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:12px;font-size:12px;letter-spacing:.1em;text-transform:uppercase">` +
    primaryLinks +
    `<li><a href="/current-issue">Current Issue</a></li>` +
    `<li><a href="/archive">Archive</a></li>` +
    `<li><a href="/topics">Topics</a></li>` +
    `<li><a href="/authors">Contributors</a></li>` +
    `</ul>` +
    (secondaryLinks
      ? `<details style="margin-top:8px"><summary style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888;cursor:pointer">More sections</summary>` +
        `<ul style="list-style:none;padding:0;margin:8px 0 0;display:flex;flex-wrap:wrap;gap:12px;font-size:12px">` +
        secondaryLinks +
        `</ul></details>`
      : "") +
    `</nav>` +
    `</header>`;

  const footer =
    `<footer data-ssr-chrome="1" style="border-top:1px solid #ddd;margin-top:48px;padding:24px 20px;font-size:13px;color:#555">` +
    `<nav aria-label="Footer: about">` +
    `<p style="margin:0 0 4px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#888">About Gallery</p>` +
    `<ul style="list-style:none;padding:0;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:12px">` +
    `<li><a href="/about">About</a></li>` +
    `<li><a href="/contact">Contact</a></li>` +
    `<li><a href="/masthead">Masthead</a></li>` +
    `<li><a href="/editorial-standards">Editorial standards</a></li>` +
    `<li><a href="/corrections">Corrections</a></li>` +
    `<li><a href="/media-pack">Media pack</a></li>` +
    `</ul>` +
    `</nav>` +
    `<nav aria-label="Footer: policies">` +
    `<p style="margin:0 0 4px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#888">Policies</p>` +
    `<ul style="list-style:none;padding:0;margin:0 0 12px;display:flex;flex-wrap:wrap;gap:12px">` +
    `<li><a href="/privacy">Privacy</a></li>` +
    `<li><a href="/terms">Terms</a></li>` +
    `<li><a href="/cookies">Cookies</a></li>` +
    `</ul>` +
    `</nav>` +
    `<nav aria-label="Footer: machine-readable">` +
    `<p style="margin:0 0 4px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#888">For developers &amp; agents</p>` +
    `<ul style="list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:12px">` +
    `<li><a href="/developers">Developers</a></li>` +
    `<li><a href="/sitemap">Sitemap</a></li>` +
    `<li><a href="/sitemap.xml">XML sitemap</a></li>` +
    `<li><a href="/rss.xml">RSS</a></li>` +
    `<li><a href="/llms.txt">llms.txt</a></li>` +
    `<li><a href="/AGENTS.md">AGENTS.md</a></li>` +
    `</ul>` +
    `</nav>` +
    `<p style="margin:16px 0 0;color:#888;font-size:12px">© Factory Publishing Ltd · Jersey, Channel Islands · In print since 2004.</p>` +
    `</footer>`;

  return { header, footer };
}

// ---------- head block builder ----------

function buildHeadBlock(meta: RouteMeta, origin: string, pathname: string): string {
  const url = meta.canonical ?? (origin + pathname);
  const title = /gallery/i.test(meta.title) ? meta.title : `${meta.title} — ${SITE_NAME}`;
  const desc = trimDesc(meta.description);
  const image = meta.image || (origin + DEFAULT_OG_IMAGE);
  const type = meta.type || "website";

  const tags: string[] = [];
  tags.push(`<title>${attr(title)}</title>`);
  if (desc) tags.push(`<meta name="description" content="${attr(desc)}" data-ssr="1">`);
  if (meta.keywords) tags.push(`<meta name="keywords" content="${attr(meta.keywords)}" data-ssr="1">`);
  tags.push(`<link rel="canonical" href="${attr(url)}" data-ssr="1">`);
  if (meta.mdAlternate) {
    tags.push(
      `<link rel="alternate" type="text/markdown" href="${attr(meta.mdAlternate)}" data-ssr="1">`,
    );
  }

  // RSS auto-discovery — feed readers + browser omnibox pick this up
  // from the head of every page.
  tags.push(`<link rel="alternate" type="application/rss+xml" title="Gallery — latest" href="${attr(origin + "/rss.xml")}" data-ssr="1">`);

  // WebMCP manifest discovery — in-page agents look for this link to
  // find the tool surface; the runtime module registers the same tools
  // on navigator.modelContext for live invocation.
  tags.push(`<link rel="webmcp" href="${attr(origin + "/webmcp.json")}" type="application/json" data-ssr="1">`);

  // Open Graph
  tags.push(`<meta property="og:type" content="${attr(type)}" data-ssr="1">`);
  tags.push(`<meta property="og:site_name" content="${attr(SITE_NAME)}" data-ssr="1">`);
  tags.push(`<meta property="og:title" content="${attr(title)}" data-ssr="1">`);
  if (desc) tags.push(`<meta property="og:description" content="${attr(desc)}" data-ssr="1">`);
  tags.push(`<meta property="og:url" content="${attr(url)}" data-ssr="1">`);
  tags.push(`<meta property="og:locale" content="en_GB" data-ssr="1">`);
  tags.push(`<meta property="og:image" content="${attr(image)}" data-ssr="1">`);

  // Article-specific OG
  if (type === "article") {
    if (meta.publishedAt) tags.push(`<meta property="article:published_time" content="${attr(meta.publishedAt)}" data-ssr="1">`);
    if (meta.updatedAt) tags.push(`<meta property="article:modified_time" content="${attr(meta.updatedAt)}" data-ssr="1">`);
    if (meta.authorName) tags.push(`<meta property="article:author" content="${attr(meta.authorName)}" data-ssr="1">`);
    if (meta.section) tags.push(`<meta property="article:section" content="${attr(meta.section)}" data-ssr="1">`);
    for (const t of meta.tags || []) tags.push(`<meta property="article:tag" content="${attr(t)}" data-ssr="1">`);
  }

  // Twitter
  tags.push(`<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" data-ssr="1">`);
  tags.push(`<meta name="twitter:title" content="${attr(title)}" data-ssr="1">`);
  if (desc) tags.push(`<meta name="twitter:description" content="${attr(desc)}" data-ssr="1">`);
  if (image) tags.push(`<meta name="twitter:image" content="${attr(image)}" data-ssr="1">`);

  // JSON-LD
  const lds = meta.jsonLd
    ? (Array.isArray(meta.jsonLd) ? meta.jsonLd : [meta.jsonLd])
    : [];
  for (const ld of lds) {
    tags.push(`<script type="application/ld+json" data-ssr="1">${jsonForScript(ld)}</script>`);
  }

  return tags.join("\n    ");
}

function injectIntoHead(template: string, metaBlock: string): string {
  let html = template;
  // Strip every tag we re-emit from SSR so Googlebot doesn't see two
  // conflicting signals per property. Previously the Vite shell's
  // static og:title="Gallery — Jersey's life & style magazine" +
  // og:type="website" + generic twitter:* tags stayed in the response
  // alongside the SSR tags, giving Google contradictory metadata and
  // triggering "Soft 404" verdicts on real article pages.
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/gi, "");
  html = html.replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, "");
  html = html.replace(/<meta\s+property=["']og:[^"']+["'][^>]*>\s*/gi, "");
  html = html.replace(/<meta\s+name=["']twitter:[^"']+["'][^>]*>\s*/gi, "");
  html = html.replace(/<link\s+rel=["']canonical["'][^>]*>\s*/gi, "");
  const injection = `<!-- ssr:seo-start -->\n    ${metaBlock}\n    <!-- ssr:seo-end -->\n  `;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, injection + "</head>");
  } else {
    html = html.replace(/<body/i, injection + "<body");
  }
  return html;
}

function injectIntoBody(
  template: string,
  bodyHtml: string,
  chrome?: { header: string; footer: string },
): string {
  if (!bodyHtml && !chrome) return template;
  // Replace the empty <div id="root"></div> with one carrying content.
  // React's createRoot().render() replaces the children on mount, so
  // this is only visible to crawlers + the first ~100ms before React
  // paints.
  const header = chrome?.header || "";
  const footer = chrome?.footer || "";
  return template.replace(
    /<div id="root">\s*<\/div>/i,
    `<div id="root"><div data-ssr-fallback="1" style="font-family:Georgia,serif;max-width:1040px;margin:0 auto;padding:0 20px;line-height:1.6;color:#333">${header}<main style="max-width:760px;margin:0 auto">${bodyHtml}</main>${footer}</div></div>`,
  );
}

async function loadTemplate(mode: "dev" | "prod"): Promise<string> {
  if (mode === "dev") {
    return fs.promises.readFile(
      path.resolve(import.meta.dirname, "..", "client", "index.html"),
      "utf-8",
    );
  }
  return fs.promises.readFile(
    path.resolve(import.meta.dirname, "public", "index.html"),
    "utf-8",
  );
}

// ---------- site-wide JSON-LD ----------

export function buildOrganizationLd(origin: string): object {
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": `${origin}/#organization`,
    name: SITE_NAME,
    alternateName: "Gallery Magazine",
    url: origin,
    logo: { "@type": "ImageObject", url: `${origin}${DEFAULT_LOGO}` },
    description:
      "Jersey's life and style magazine — in print since 2004. Features, fashion, culture, events, paparazzi and business from the Channel Islands.",
    // Product terms the brand should rank for when paired with "Gallery".
    // Ora's brand-discoverability check reads the keywords here (and the
    // <meta name="keywords"> on the homepage) to form "<brand> + <term>"
    // Google queries, then checks whether the domain is in the top 10.
    keywords: HOMEPAGE_KEYWORDS,
    foundingDate: "2004",
    areaServed: { "@type": "AdministrativeArea", name: "Jersey, Channel Islands" },
    contactPoint: {
      "@type": "ContactPoint",
      email: "editorial@gallery.je",
      contactType: "editorial",
      areaServed: "JE",
      availableLanguage: ["English"],
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "St Helier",
      addressRegion: "Jersey",
      addressCountry: "JE",
    },
    sameAs: [
      "https://www.instagram.com/gallery_mag/",
      "https://www.facebook.com/gallerymagjsy",
      "https://www.linkedin.com/company/gallery-magazine-jersey/",
      "https://github.com/factoryjersey",
    ],
  };
}

function buildWebSiteLd(origin: string): object {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    url: origin,
    name: SITE_NAME,
    publisher: { "@id": `${origin}/#organization` },
    inLanguage: "en-GB",
  };
}

// ---------- helpers ----------

type BreadcrumbEntry = { name: string; url: string };

/** Build a schema.org BreadcrumbList from the given rungs. First rung
 *  is implicit as Home — callers pass only the trailing path. */
function buildBreadcrumbLd(origin: string, trail: BreadcrumbEntry[]): object {
  const items = [
    { name: SITE_NAME, url: origin + "/" },
    ...trail,
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

// ---------- per-route resolvers ----------

type Handler = (req: Request, origin: string) => Promise<RouteMeta | null>;

async function resolveHome(_req: Request, origin: string): Promise<RouteMeta> {
  let latest: Array<{ slug: string; title: string }> = [];
  try {
    const r = await storage.getArticles({
      status: "published", contentType: "article", limit: 8,
      orderBy: "publishedAt", orderDir: "desc",
    } as any);
    latest = (r.articles || []).map((a: any) => ({ slug: a.slug, title: a.title }));
  } catch {}
  const latestList = latest
    .map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`)
    .join("");

  const bodyHtml =
    `<h1>Gallery — Jersey's life &amp; style magazine</h1>` +
    `<p>Gallery is Jersey's life and style magazine, in print since 2004. ` +
    `Every issue brings you the Channel Islands' best features, fashion shoots, ` +
    `culture, events coverage, paparazzi galleries and business reporting — ` +
    `the people, places and stories shaping Jersey.</p>` +
    (latestList ? `<h2>Latest articles</h2><ul>${latestList}</ul>` : "") +
    `<h2>Explore</h2>` +
    `<ul>` +
    `<li><a href="/current-issue">Current Issue</a></li>` +
    `<li><a href="/archive">Back Issues</a></li>` +
    `<li><a href="/authors">Contributors</a></li>` +
    `<li><a href="/about">About Gallery</a></li>` +
    `<li><a href="/media-pack">Advertise with us</a></li>` +
    `<li><a href="/sitemap.xml">XML sitemap</a></li>` +
    `<li><a href="/llms.txt">LLM index (llms.txt)</a></li>` +
    `</ul>`;

  return {
    title: "Gallery — Jersey's life & style magazine",
    description:
      "Jersey's life and style magazine. In print since 2004. Features, fashion, culture, events, paparazzi and business from the Channel Islands.",
    keywords: HOMEPAGE_KEYWORDS,
    jsonLd: [buildOrganizationLd(origin), buildWebSiteLd(origin)],
    bodyHtml,
    mdAlternate: `${origin}/index.md`,
    type: "website",
  };
}

async function fetchRelatedForArticle(sourceId: string, categoryId: string | null): Promise<Array<{ slug: string; title: string }>> {
  try {
    const { rows } = await db.execute(sql`
      WITH source_tags AS (
        SELECT tag_id FROM article_tags WHERE article_id = ${sourceId}
      )
      SELECT a.slug, a.title,
             ((CASE WHEN a.category_id = ${categoryId} THEN 3 ELSE 0 END)
              + COALESCE((SELECT COUNT(*)::int FROM article_tags at
                           WHERE at.article_id = a.id
                             AND at.tag_id IN (SELECT tag_id FROM source_tags)), 0)
             ) AS score
        FROM articles a
        LEFT JOIN categories c ON c.id = a.category_id
       WHERE a.id <> ${sourceId}
         AND a.status = 'published'
         AND a.content_type <> 'gallery'
         AND COALESCE(c.slug, '') <> 'edito'
       ORDER BY score DESC,
                COALESCE(a.published_at, a.created_at) DESC
       LIMIT 5
    `);
    return (rows as Array<{ slug: string; title: string; score: number }>)
      .filter((r) => r.score > 0)
      .map((r) => ({ slug: r.slug, title: r.title }));
  } catch {
    return [];
  }
}

// ---------- fallback-image waterfall for imageless articles ----------
// 1,400+ older imported articles have no featured image, no body
// <img>, nothing. Google was soft-404'ing these because the SSR body
// read as a shell. Waterfall picks the best available contextual
// image. `isReal` = false means we fell back to the generic brand
// collage; callers should skip JSON-LD `image` and the inline
// <figure> in that case to avoid attaching the same pixels as "hero"
// to thousands of pages (Google treats that as duplicate signal).

interface ResolvedImage { url: string; isReal: boolean }

// Lazy per-process caches — article pages hit /article/:slug per
// request; these avoid re-querying issues/categories for every call.
const issueCoverCache = new Map<number, string | null>();
const categoryCoverCache = new Map<string, string | null>();

async function getIssueCover(issueNumber: number): Promise<string | null> {
  if (issueCoverCache.has(issueNumber)) return issueCoverCache.get(issueNumber)!;
  try {
    const [row] = await db
      .select({ coverImage: issues.coverImage })
      .from(issues)
      .where(eq(issues.number, issueNumber))
      .limit(1);
    const cover = row?.coverImage || null;
    issueCoverCache.set(issueNumber, cover);
    return cover;
  } catch {
    issueCoverCache.set(issueNumber, null);
    return null;
  }
}

async function getCategoryRepresentativeImage(categoryId: string): Promise<string | null> {
  if (categoryCoverCache.has(categoryId)) return categoryCoverCache.get(categoryId)!;
  try {
    const [row] = await db
      .select({ featuredImage: articles.featuredImage })
      .from(articles)
      .where(and(
        eq(articles.categoryId, categoryId),
        eq(articles.status, "published"),
        isNotNull(articles.featuredImage),
      ))
      .orderBy(desc(articles.publishedAt))
      .limit(1);
    const image = row?.featuredImage || null;
    categoryCoverCache.set(categoryId, image);
    return image;
  } catch {
    categoryCoverCache.set(categoryId, null);
    return null;
  }
}

async function resolveSsrImage(article: ArticleWithDetails, origin: string): Promise<ResolvedImage> {
  // 1. Direct featured / variant images on the article row.
  const direct = article.featuredImage
    || (article as any).splashImage
    || (article as any).heroImage
    || (article as any).squareImage
    || (article as any).issueImage;
  if (direct && typeof direct === "string") return { url: direct, isReal: true };

  // 2. First inline <img src> in the article body.
  const bodyMatch = /<img[^>]+src="([^"]+)"/i.exec(article.content || "");
  if (bodyMatch && /^https?:\/\//i.test(bodyMatch[1])) {
    return { url: bodyMatch[1], isReal: true };
  }

  // 3. First http(s) URL in galleryImages JSON.
  const gallery = Array.isArray((article as any).galleryImages) ? (article as any).galleryImages : [];
  const firstGallery = gallery.find((g: any) => g && typeof g.url === "string" && /^https?:\/\//i.test(g.url));
  if (firstGallery) return { url: firstGallery.url, isReal: true };

  // 4. Cover image of the print issue this article belongs to.
  if ((article as any).issueNumber) {
    const cover = await getIssueCover((article as any).issueNumber);
    if (cover) return { url: cover, isReal: true };
  }

  // 5. A representative image from the same category. Marked
  //    isReal=false: this image is thematically related but isn't
  //    "about" this specific article, so we don't want Google
  //    attaching the same NewsArticle.image URL to 20+ pages in the
  //    same category as duplicate structured data. It still renders
  //    in og:image and in the body <figure> so crawlers see a page
  //    with real content, just not in JSON-LD.
  if (article.categoryId) {
    const catImage = await getCategoryRepresentativeImage(article.categoryId);
    if (catImage) return { url: catImage, isReal: false };
  }

  // 6. Brand collage fallback — real editorial image, better than the
  //    duplicated-logo-everywhere alternative. Same isReal=false logic
  //    as category tier: fine for meta tags, not for structured data.
  return { url: `${origin}${FALLBACK_HERO_IMAGE}`, isReal: false };
}

async function resolveArticle(req: Request, origin: string): Promise<RouteMeta | null> {
  const slug = req.params.slug;
  if (!slug) return null;
  const article = await storage.getArticleBySlug(slug);
  if (!article || article.status !== "published") return null;
  const canonical = `${origin}/article/${slug}`;
  const { url: image, isReal: imageIsReal } = await resolveSsrImage(article, origin);
  const published = article.publishedAt ? new Date(article.publishedAt as any).toISOString() : undefined;
  const updated = article.updatedAt ? new Date(article.updatedAt as any).toISOString() : undefined;
  const authorName = article.author?.name || undefined;
  const authorSlug = article.author?.slug || undefined;
  const section = article.category?.name || undefined;
  const tagList = (article.tags || [])
    .filter((t: any) => t && t.name && t.slug)
    .map((t: any) => ({ name: t.name as string, slug: t.slug as string }));
  const tagNames = tagList.map((t) => t.name);
  const rawDesc = article.excerpt && article.excerpt.trim()
    ? article.excerpt
    : stripHtml(article.content || "");

  const newsArticle: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: trimDesc(rawDesc) || undefined,
    mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    url: canonical,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: origin,
      logo: { "@type": "ImageObject", url: `${origin}${DEFAULT_LOGO}` },
    },
    // Only emit as NewsArticle.image when it's a real content image
    // we chose for this specific article. The brand-collage fallback
    // is good enough as an OG/Twitter image (where a default is
    // normal) but would attach the same pixels to thousands of
    // articles if emitted here.
    image: imageIsReal ? [image] : undefined,
    datePublished: published,
    dateModified: updated,
    author: authorName
      ? (authorSlug
        ? { "@type": "Person", name: authorName, url: `${origin}/author/${authorSlug}` }
        : { "@type": "Person", name: authorName })
      : undefined,
    articleSection: section,
    keywords: tagNames.length ? tagNames.join(", ") : undefined,
    inLanguage: "en-GB",
    isAccessibleForFree: true,
    // speakable — hints to voice assistants (Google Assistant, Alexa
    // "Read" etc.) which parts of the article to read aloud: the
    // headline and the first paragraph of article body.
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "article p:first-of-type"],
    },
  };

  // Breadcrumb trail: Home > Category > Title. If there's no category
  // we fall back to Home > Title.
  const breadcrumbTrail: BreadcrumbEntry[] = [];
  if (section && article.category?.slug) {
    breadcrumbTrail.push({ name: section, url: `${origin}/category/${article.category.slug}` });
  }
  breadcrumbTrail.push({ name: article.title, url: canonical });
  const breadcrumbLd = buildBreadcrumbLd(origin, breadcrumbTrail);

  const bylineHtml = authorName
    ? (authorSlug
      ? `By <a href="/author/${esc(authorSlug)}">${esc(authorName)}</a>`
      : `By ${esc(authorName)}`)
    : "";
  const dateLine = published
    ? new Date(published).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })
    : "";
  const standfirst = article.excerpt ? `<p><em>${esc(article.excerpt)}</em></p>` : "";
  const sectionSlug = article.category?.slug;
  const sectionHtml = section
    ? (sectionSlug
      ? `<a href="/category/${esc(sectionSlug)}">${esc(section)}</a>`
      : esc(section))
    : "Article";
  const breadcrumbNav =
    `<nav aria-label="Breadcrumb" style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase;margin-bottom:16px">` +
    `<a href="/">Home</a>` +
    (sectionSlug && section ? ` / <a href="/category/${esc(sectionSlug)}">${esc(section)}</a>` : "") +
    ` / <strong>${esc(article.title)}</strong>` +
    `</nav>`;
  // Tag links so each article seeds inbound discovery for every topic
  // hub. Topics index only surfaces tags with 3+ articles, but a tag
  // with one article still deserves a crawlable link so Google can
  // find the hub when a second article is added later.
  const tagLinksHtml = tagList.length
    ? `<p style="margin:16px 0 0;font-size:12px;letter-spacing:.05em"><span style="color:#888">Topics: </span>` +
      tagList
        .map((t) => `<a href="/topic/${esc(t.slug)}" style="margin-right:8px">${esc(t.name)}</a>`)
        .join("") +
      `</p>`
    : "";
  // Related articles — fetched here so crawlers that don't execute JS
  // still see the deeper link trail from every article. Reader-facing
  // related-articles widget renders client-side via <RelatedArticles>;
  // this is the SSR fallback with the same picks.
  const related = article.categoryId
    ? await fetchRelatedForArticle(article.id, article.categoryId)
    : [];
  const relatedHtml = related.length
    ? `<footer style="margin-top:40px;padding-top:24px;border-top:1px solid #ddd">` +
      `<h2 style="font-size:14px;letter-spacing:.1em;text-transform:uppercase;color:#666">Read next</h2>` +
      `<ul>${related.map((r) => `<li><a href="/article/${esc(r.slug)}">${esc(r.title)}</a></li>`).join("")}</ul>` +
      `</footer>`
    : "";

  // Featured image at the top — helps crawlers (and AI retrievers) see
  // the hero image without executing JS, and gives thin-text articles
  // (event photo galleries, image-first posts) a real body in SSR.
  // Always render a <figure> — even an imageless article gets the
  // resolved waterfall image (issue cover → category sibling → brand
  // collage) so Googlebot sees a page with real content, not a shell.
  // The brand-collage fallback uses eager loading because it's small.
  const featuredFigureHtml = `<figure><img src="${esc(image)}" alt="${esc(article.title)}" loading="eager"></figure>`;
  // Gallery grid — Gallery's events / photo-coverage articles store
  // their body in galleryImages JSON rather than article.content. The
  // client-side React gallery renders these; SSR emits plain <img>
  // elements so no-JS crawlers see the actual content, not an empty
  // <article>. Alt text defaults to the caption, then to the headline.
  const galleryImages = Array.isArray(article.galleryImages) ? article.galleryImages : [];
  const galleryHtml = galleryImages.length
    ? `<section aria-label="Gallery">` +
      galleryImages
        .filter((g: any) => g && typeof g.url === "string" && /^https?:\/\//i.test(g.url))
        .map((g: any) => {
          const alt = (g.caption && String(g.caption).trim()) || article.title;
          const caption = g.caption ? `<figcaption>${esc(String(g.caption))}</figcaption>` : "";
          return `<figure><img src="${esc(g.url)}" alt="${esc(alt)}" loading="lazy">${caption}</figure>`;
        })
        .join("") +
      `</section>`
    : "";

  const bodyHtml =
    breadcrumbNav +
    `<article>` +
    `<header><p style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">${sectionHtml}</p>` +
    `<h1>${esc(article.title)}</h1>` +
    `<p style="color:#666">${bylineHtml}${bylineHtml && dateLine ? " · " : ""}${dateLine}</p></header>` +
    featuredFigureHtml +
    standfirst +
    (article.content || "") +
    galleryHtml +
    tagLinksHtml +
    relatedHtml +
    `</article>`;

  return {
    title: article.title,
    description: trimDesc(rawDesc),
    canonical,
    image,
    jsonLd: [newsArticle, breadcrumbLd],
    bodyHtml,
    mdAlternate: `${canonical}.md`,
    type: "article",
    publishedAt: published,
    updatedAt: updated,
    authorName,
    authorSlug,
    section,
    tags: tagNames,
  };
}

async function resolveCategory(req: Request, origin: string): Promise<RouteMeta | null> {
  const slug = req.params.slug;
  if (!slug) return null;
  const all = await storage.getAllCategories();
  const cat = (all || []).find((c: any) => c.slug === slug);
  if (!cat) return null;

  let latest: Array<{ slug: string; title: string }> = [];
  try {
    const r = await storage.getArticles({
      status: "published", categoryId: cat.id,
      limit: 20, orderBy: "publishedAt", orderDir: "desc",
    } as any);
    latest = (r.articles || []).map((a: any) => ({ slug: a.slug, title: a.title }));
  } catch {}
  const listHtml = latest.length
    ? `<ul>${latest.map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`).join("")}</ul>`
    : `<p>No articles yet in this category.</p>`;

  const descText = (cat as any).description
    ? String((cat as any).description)
    : `${cat.name} coverage from Gallery — Jersey's life & style magazine. Features, interviews and reports from the Channel Islands on ${cat.name.toLowerCase()}.`;

  return {
    title: `${cat.name}`,
    description: descText,
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <strong>${esc(cat.name)}</strong></nav>` +
      `<h1>${esc(cat.name)}</h1>` +
      `<p>${esc(descText)}</p>` +
      `<h2>Latest in ${esc(cat.name)}</h2>` +
      listHtml,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `${cat.name} — Gallery`,
        url: `${origin}/category/${cat.slug}`,
        isPartOf: { "@id": `${origin}/#website` },
        about: { "@type": "Thing", name: cat.name },
      },
      buildBreadcrumbLd(origin, [
        { name: cat.name, url: `${origin}/category/${cat.slug}` },
      ]),
    ],
    type: "website",
  };
}

async function resolveTopic(req: Request, origin: string): Promise<RouteMeta | null> {
  const slug = req.params.slug;
  if (!slug) return null;
  const tagRows = await db.select().from(tags).where(eq(tags.slug, slug)).limit(1);
  const tag = tagRows[0];
  if (!tag) return null;

  // Articles carrying this tag, newest first. Cap at 100 — any more
  // and the page is unreadable; any less and a deep archive looks
  // thin.
  const artRows = await db
    .select({ slug: articles.slug, title: articles.title, publishedAt: articles.publishedAt, section: categories.name })
    .from(articleTags)
    .innerJoin(articles, eq(articleTags.articleId, articles.id))
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .where(and(eq(articleTags.tagId, tag.id), eq(articles.status, "published")))
    .orderBy(desc(articles.publishedAt))
    .limit(100);

  if (!artRows.length) return null; // tag exists but nothing published — show 404

  const listHtml = artRows
    .map((a) => {
      const d = a.publishedAt
        ? new Date(a.publishedAt as any).toLocaleDateString("en-GB", { year: "numeric", month: "long" })
        : "";
      const sec = a.section ? ` <span style="color:#888">— ${esc(a.section)}</span>` : "";
      return `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a>${sec}${d ? ` <span style="color:#aaa">(${esc(d)})</span>` : ""}</li>`;
    })
    .join("");

  const count = artRows.length;
  const summary =
    `${count === 100 ? "100+" : count} article${count === 1 ? "" : "s"} tagged ${tag.name}` +
    ` from Gallery Magazine's back-catalogue — Jersey's life and style magazine since 2004.`;

  return {
    title: `${tag.name}`,
    description:
      `${tag.name} coverage from Gallery, Jersey's life & style magazine. ` +
      `${summary} Features, interviews, reviews and reports tagged ${tag.name.toLowerCase()}.`,
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <a href="/topics">Topics</a> / <strong>${esc(tag.name)}</strong></nav>` +
      `<h1>${esc(tag.name)}</h1>` +
      `<p>${esc(summary)}</p>` +
      `<ul>${listHtml}</ul>` +
      `<p style="margin-top:24px;color:#888;font-size:14px"><a href="/topics">Browse all topics</a> · <a href="/rss.xml">RSS feed</a></p>`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `${tag.name} — Gallery`,
        url: `${origin}/topic/${tag.slug}`,
        isPartOf: { "@id": `${origin}/#website` },
        about: { "@type": "Thing", name: tag.name },
        description: summary,
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: count,
          itemListElement: artRows.slice(0, 20).map((a, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${origin}/article/${a.slug}`,
            name: a.title,
          })),
        },
      },
      buildBreadcrumbLd(origin, [
        { name: "Topics", url: `${origin}/topics` },
        { name: tag.name, url: `${origin}/topic/${tag.slug}` },
      ]),
    ],
    type: "website",
  };
}

async function resolveTopics(_req: Request, origin: string): Promise<RouteMeta> {
  // Only show topics with 3+ published articles — thin topics clutter
  // without adding value. This leaves the meaningful hubs.
  const { rows } = await db.execute(sql`
    SELECT t.slug, t.name, COUNT(*)::int AS n
      FROM tags t
      INNER JOIN article_tags at ON at.tag_id = t.id
      INNER JOIN articles a ON a.id = at.article_id
     WHERE a.status = 'published'
     GROUP BY t.id, t.slug, t.name
    HAVING COUNT(*) >= 3
     ORDER BY t.name
  `);
  const topicsList = rows as Array<{ slug: string; name: string; n: number }>;

  const listHtml = topicsList.length
    ? `<ul>${topicsList.map((t) => `<li><a href="/topic/${esc(t.slug)}">${esc(t.name)}</a> <span style="color:#888">(${t.n})</span></li>`).join("")}</ul>`
    : `<p>No topics with enough articles yet.</p>`;

  return {
    title: "Topics",
    description:
      "Browse Gallery Magazine by topic — every subject Gallery has covered in print and online since 2004, with the number of articles on each.",
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <strong>Topics</strong></nav>` +
      `<h1>Gallery topics</h1>` +
      `<p>Every subject Gallery has covered since 2004. Each topic page lists the articles filed under it; a topic appears here once we have three or more published articles on it.</p>` +
      listHtml +
      `<p style="margin-top:24px;color:#888;font-size:14px">${topicsList.length} topic${topicsList.length === 1 ? "" : "s"} · also browse by <a href="/sitemap">section</a>, by <a href="/authors">author</a> or by <a href="/archive">issue</a>.</p>`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Gallery topics",
        url: `${origin}/topics`,
        isPartOf: { "@id": `${origin}/#website` },
        description: "Index of every topic Gallery Magazine covers.",
      },
      buildBreadcrumbLd(origin, [
        { name: "Topics", url: `${origin}/topics` },
      ]),
    ],
    type: "website",
  };
}

async function resolveAuthorPage(req: Request, origin: string): Promise<RouteMeta | null> {
  const slug = req.params.slug;
  if (!slug) return null;
  const rows = await db.select().from(authors).where(eq(authors.slug, slug)).limit(1);
  const author = rows[0];
  if (!author) return null;
  const artRows = await db
    .select({ slug: articles.slug, title: articles.title })
    .from(articles)
    .where(and(eq(articles.authorId, author.id), eq(articles.status, "published")))
    .orderBy(desc(articles.publishedAt))
    .limit(30);
  // Beat / specialism — distinct categories this author has been
  // published in. Powers Person.knowsAbout for the LLM citation
  // signal "this journalist covers X".
  const beatRows = await db
    .selectDistinct({ name: categories.name })
    .from(articles)
    .innerJoin(categories, eq(articles.categoryId, categories.id))
    .where(and(eq(articles.authorId, author.id), eq(articles.status, "published")));
  const knowsAbout = beatRows.map((r) => r.name).filter(Boolean) as string[];
  const listHtml = artRows.length
    ? `<ul>${artRows.map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`).join("")}</ul>`
    : `<p>No published articles yet.</p>`;
  const bio = (author.bio as string | null) || "";
  const role = (author.defaultRole as string | null) || "Writer";
  const descText = bio
    ? trimDesc(bio)
    : `${author.name}, ${role.toLowerCase()} for Gallery Magazine — Jersey's life and style publication since 2004.`;
  const beatLine = knowsAbout.length
    ? `<p style="color:#666">Covers: ${knowsAbout.map(esc).join(", ")}.</p>`
    : "";
  return {
    title: `${author.name}`,
    description: descText,
    image: (author.photoUrl as string | null) || undefined,
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <a href="/authors">Contributors</a> / <strong>${esc(author.name)}</strong></nav>` +
      `<h1>${esc(author.name)}</h1>` +
      `<p style="color:#666">${esc(role)}, Gallery Magazine</p>` +
      beatLine +
      (bio ? `<p>${esc(bio)}</p>` : `<p>${esc(descText)}</p>`) +
      `<h2>Published articles</h2>` +
      listHtml,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Person",
        name: author.name,
        url: `${origin}/author/${author.slug}`,
        image: author.photoUrl || undefined,
        description: bio || undefined,
        jobTitle: role,
        worksFor: { "@id": `${origin}/#organization` },
        knowsAbout: knowsAbout.length ? knowsAbout : undefined,
        email: author.email || undefined,
      },
      buildBreadcrumbLd(origin, [
        { name: "Contributors", url: `${origin}/authors` },
        { name: author.name, url: `${origin}/author/${author.slug}` },
      ]),
    ],
    type: "website",
  };
}

async function resolveContributorPage(req: Request, origin: string): Promise<RouteMeta | null> {
  const slug = req.params.slug;
  if (!slug) return null;
  const rows = await db.select().from(contributors).where(eq(contributors.slug, slug)).limit(1);
  const c = rows[0];
  if (!c) return null;
  const artRows = await db
    .select({ slug: articles.slug, title: articles.title })
    .from(articleContributors)
    .innerJoin(articles, eq(articleContributors.articleId, articles.id))
    .where(and(eq(articleContributors.contributorId, c.id), eq(articles.status, "published")))
    .orderBy(desc(articles.publishedAt))
    .limit(30);
  // Beats — categories this contributor has been credited on.
  const beatRows = await db
    .selectDistinct({ name: categories.name })
    .from(articleContributors)
    .innerJoin(articles, eq(articleContributors.articleId, articles.id))
    .innerJoin(categories, eq(articles.categoryId, categories.id))
    .where(and(eq(articleContributors.contributorId, c.id), eq(articles.status, "published")));
  const knowsAbout = beatRows.map((r) => r.name).filter(Boolean) as string[];
  const listHtml = artRows.length
    ? `<ul>${artRows.map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`).join("")}</ul>`
    : `<p>No credited articles yet.</p>`;
  const bio = (c.bio as string | null) || "";
  const role = (c.defaultRole as string | null) || "Contributor";
  const descText = bio
    ? trimDesc(bio)
    : `${c.name}, ${role.toLowerCase()} for Gallery Magazine — Jersey's life and style publication since 2004.`;
  const beatLine = knowsAbout.length
    ? `<p style="color:#666">Covers: ${knowsAbout.map(esc).join(", ")}.</p>`
    : "";
  return {
    title: `${c.name}`,
    description: descText,
    image: (c.photoUrl as string | null) || undefined,
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <a href="/authors">Contributors</a> / <strong>${esc(c.name)}</strong></nav>` +
      `<h1>${esc(c.name)}</h1>` +
      `<p style="color:#666">${esc(role)}, Gallery Magazine</p>` +
      beatLine +
      (bio ? `<p>${esc(bio)}</p>` : `<p>${esc(descText)}</p>`) +
      `<h2>Credited work</h2>` +
      listHtml,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "Person",
        name: c.name,
        url: `${origin}/contributor/${c.slug}`,
        image: c.photoUrl || undefined,
        description: bio || undefined,
        jobTitle: role,
        worksFor: { "@id": `${origin}/#organization` },
        knowsAbout: knowsAbout.length ? knowsAbout : undefined,
      },
      buildBreadcrumbLd(origin, [
        { name: "Contributors", url: `${origin}/authors` },
        { name: c.name, url: `${origin}/contributor/${c.slug}` },
      ]),
    ],
    type: "website",
  };
}

async function resolveAuthorsList(_req: Request, _origin: string): Promise<RouteMeta> {
  const rows = await db
    .select({ slug: authors.slug, name: authors.name })
    .from(authors)
    .where(isNotNull(authors.slug))
    .orderBy(authors.name);
  const listHtml = rows
    .filter((r) => r.slug)
    .map((r) => `<li><a href="/author/${esc(r.slug!)}">${esc(r.name)}</a></li>`)
    .join("");
  return {
    title: "Contributors",
    description:
      "Writers, photographers, stylists and other contributors to Gallery Magazine — Jersey's life and style publication since 2004.",
    bodyHtml:
      `<h1>Gallery contributors</h1>` +
      `<p>Writers, photographers and editors whose work appears in Gallery. Each profile links to their published articles.</p>` +
      `<ul>${listHtml}</ul>`,
    type: "website",
  };
}

async function resolveArchive(_req: Request, _origin: string): Promise<RouteMeta> {
  const rows = await db
    .select({ number: issues.number, displayLabel: issues.displayLabel, publishedAt: issues.publishedAt })
    .from(issues)
    .where(sql`${issues.publishedAt} IS NOT NULL AND ${issues.publishedAt} <= now()`)
    .orderBy(desc(issues.number));
  const listHtml = rows
    .map((r) => {
      const d = r.publishedAt
        ? new Date(r.publishedAt as any).toLocaleDateString("en-GB", { year: "numeric", month: "long" })
        : "";
      const label = r.displayLabel || `Issue ${r.number}`;
      return `<li>Gallery #${r.number}${label ? ` — ${esc(label)}` : ""}${d ? ` <span style="color:#888">(${esc(d)})</span>` : ""}</li>`;
    })
    .join("");
  return {
    title: "Back Issues Archive",
    description:
      "Browse Gallery Magazine's complete back-catalogue, every issue since 2004 — fashion, features, culture and events coverage from Jersey, Channel Islands.",
    bodyHtml:
      `<h1>Back Issues Archive</h1>` +
      `<p>Every issue of Gallery Magazine since 2004. Click through to read any issue in full.</p>` +
      `<ul>${listHtml}</ul>`,
    type: "website",
  };
}

async function resolveCurrentIssue(_req: Request, _origin: string): Promise<RouteMeta> {
  const issueRows = await db
    .select({ number: issues.number, displayLabel: issues.displayLabel, publishedAt: issues.publishedAt })
    .from(issues)
    .where(sql`${issues.publishedAt} IS NOT NULL AND ${issues.publishedAt} <= now()`)
    .orderBy(desc(issues.number))
    .limit(1);
  const current = issueRows[0];
  let articleList = "";
  let subhead = "";
  if (current) {
    const artRows = await db
      .select({ slug: articles.slug, title: articles.title })
      .from(articles)
      .where(and(eq(articles.status, "published"), eq(articles.issueNumber, current.number)))
      .limit(40);
    articleList = artRows.length
      ? `<h2>In this issue</h2><ul>${artRows.map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`).join("")}</ul>`
      : "";
    const d = current.publishedAt
      ? new Date(current.publishedAt as any).toLocaleDateString("en-GB", { year: "numeric", month: "long" })
      : "";
    subhead = `<p style="color:#666">Gallery #${current.number}${current.displayLabel ? ` — ${esc(current.displayLabel)}` : ""}${d ? ` · ${esc(d)}` : ""}</p>`;
  }
  return {
    title: "Current Issue",
    description:
      "The current issue of Gallery Magazine — Jersey's life and style publication. In print and online now. Browse this issue's features, interviews and fashion shoots.",
    bodyHtml:
      `<h1>Current Issue</h1>` +
      subhead +
      `<p>Read the latest issue of Gallery Magazine, bringing you the Channel Islands' best features, fashion, culture and events coverage.</p>` +
      articleList,
    type: "website",
  };
}

async function resolveMasthead(_req: Request, origin: string): Promise<RouteMeta> {
  // Pull named editorial team from the authors table (anyone with
  // defaultRole = 'Editorial'). The admin UI lets editors mark
  // themselves this way; everything else is editable there.
  const editorialRows = await db
    .select({ name: authors.name, slug: authors.slug, role: authors.defaultRole, bio: authors.bio, photo: authors.photoUrl })
    .from(authors)
    .where(and(isNotNull(authors.slug), eq(authors.defaultRole, "Editorial")))
    .orderBy(authors.name);

  // Also pull named photographers / regular contributors from the
  // contributors table so the masthead carries the whole team.
  const teamRows = await db
    .select({ name: contributors.name, slug: contributors.slug, role: contributors.defaultRole, bio: contributors.bio, photo: contributors.photoUrl })
    .from(contributors)
    .where(and(isNotNull(contributors.slug), isNotNull(contributors.defaultRole)))
    .orderBy(contributors.name);

  const editorialHtml = editorialRows.length
    ? editorialRows.map((r) => {
      const bioLine = r.bio ? ` — ${esc(String(r.bio))}` : "";
      const roleLine = r.role ? `, ${esc(String(r.role))}` : "";
      return `<li><a href="/author/${esc(r.slug!)}"><strong>${esc(r.name)}</strong></a>${roleLine}${bioLine}</li>`;
    }).join("")
    : `<li>Editorial team listings coming soon — see <a href="/authors">all contributors</a>.</li>`;

  const teamHtml = teamRows.length
    ? teamRows.map((r) => {
      const roleLine = r.role ? ` <span style="color:#888">— ${esc(String(r.role))}</span>` : "";
      return `<li><a href="/contributor/${esc(r.slug!)}">${esc(r.name)}</a>${roleLine}</li>`;
    }).join("")
    : "";

  return {
    title: "Masthead",
    description:
      "The Gallery masthead — editors, writers, photographers and the wider team behind Jersey's life and style magazine.",
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <strong>Masthead</strong></nav>` +
      `<h1>Gallery masthead</h1>` +
      `<p>The team behind Gallery Magazine. Published by <strong>Factory Publishing Ltd</strong> in St Helier, Jersey, since 2004.</p>` +
      `<h2>Editorial</h2>` +
      `<ul>${editorialHtml}</ul>` +
      (teamHtml ? `<h2>Regular contributors</h2><ul>${teamHtml}</ul>` : "") +
      `<h2>Publisher</h2>` +
      `<p><strong>Factory Publishing Ltd</strong><br>St Helier, Jersey, Channel Islands<br>Founded 2004<br>` +
      `<a href="mailto:editorial@gallery.je">editorial@gallery.je</a></p>` +
      `<h2>Editorial policies</h2>` +
      `<ul>` +
      `<li><a href="/editorial-standards">Editorial standards + ethics</a></li>` +
      `<li><a href="/corrections">Corrections policy</a></li>` +
      `<li><a href="/about">About Gallery</a></li>` +
      `<li><a href="/contact">Contact</a></li>` +
      `</ul>`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": "AboutPage",
        name: "Gallery masthead",
        url: `${origin}/masthead`,
        mainEntity: { "@id": `${origin}/#organization` },
        description:
          "Masthead: the editors, writers, photographers and contributors behind Gallery Magazine.",
      },
      buildBreadcrumbLd(origin, [
        { name: "Masthead", url: `${origin}/masthead` },
      ]),
    ],
    type: "website",
  };
}

function resolveEditorialStandards(_req: Request, origin: string): RouteMeta {
  return {
    title: "Editorial standards",
    description:
      "Gallery's editorial standards and ethics — sourcing, fact-checking, independence, named authorship, right of reply and corrections policy.",
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <strong>Editorial standards</strong></nav>` +
      `<h1>Editorial standards + ethics</h1>` +
      `<p>Gallery Magazine has been published in Jersey, Channel Islands since 2004. This page sets out the editorial standards we hold ourselves to across print and online at gallery.je. These standards apply equally to staff writers, commissioned freelancers and columnists.</p>` +

      `<h2>Independence</h2>` +
      `<p>Gallery is independently owned and operated by Factory Publishing Ltd. Our editorial direction is set by the editor; advertisers, sponsors and commercial partners do not influence what we cover or how. Sponsored content, advertorial and partner features are clearly marked as such so readers can tell what is editorial and what is paid.</p>` +

      `<h2>Sourcing + fact-checking</h2>` +
      `<p>Features rely primarily on first-person reporting: interviews with named sources, visits to the places and businesses covered, and material our writers and photographers gather in Jersey. Quotes are checked back with sources where there is any doubt. Prices, opening times and other data points are verified before publication but can change — see "Corrections" below.</p>` +
      `<p>When we rely on third-party reporting, we attribute it in the body of the article, link to the original where possible, and name the source. We do not publish anonymous allegations about identifiable individuals.</p>` +

      `<h2>Named authorship + bylines</h2>` +
      `<p>Every editorial piece carries a named byline. You can see a writer's full published work on their <a href="/authors">contributor page</a>. Photography is credited to the photographer where available; stock or supplied images are marked.</p>` +

      `<h2>Right of reply</h2>` +
      `<p>Where an article is critical of a named person or organisation, we offer the subject a reasonable opportunity to respond before publication. Responses received after publication that raise material concerns are added to the article as an update, with the date and the nature of the change recorded.</p>` +

      `<h2>Conflicts of interest</h2>` +
      `<p>Writers declare any financial, personal or professional relationship with the subject of a piece. Material conflicts are either noted at the top of the article or the piece is reassigned. Review pieces (restaurants, hotels, products) note when a visit or sample was provided free; otherwise assume our team paid.</p>` +

      `<h2>Images + privacy</h2>` +
      `<p>Event + paparazzi photography shows people at public events who are reasonably on notice that they may be photographed. If you appear in a Gallery photograph and would like it removed, email <a href="mailto:editorial@gallery.je">editorial@gallery.je</a> and we will consider the request promptly.</p>` +

      `<h2>Corrections</h2>` +
      `<p>We correct factual errors as soon as we are made aware of them. See the full <a href="/corrections">corrections policy</a> for how to submit a correction and how we record changes.</p>` +

      `<h2>AI and automation</h2>` +
      `<p>Gallery articles are written by named human journalists. We use AI tools for routine production tasks (grammar + spellcheck, image processing, generating draft alt-text for accessibility). AI is not used to generate article text or imagery that is passed off as human work, and all editorial decisions are made by named editors.</p>` +

      `<h2>Contact the editor</h2>` +
      `<p>Questions about these standards or about a specific piece:<br>` +
      `<a href="mailto:editorial@gallery.je">editorial@gallery.je</a></p>`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": ["WebPage", "CreativeWork"],
        name: "Editorial standards + ethics",
        url: `${origin}/editorial-standards`,
        about: { "@id": `${origin}/#organization` },
        description:
          "Gallery's editorial standards: independence, sourcing, named authorship, right of reply, conflicts of interest, corrections, and AI policy.",
      },
      buildBreadcrumbLd(origin, [
        { name: "Editorial standards", url: `${origin}/editorial-standards` },
      ]),
    ],
    type: "website",
  };
}

function resolveCorrections(_req: Request, origin: string): RouteMeta {
  return {
    title: "Corrections",
    description:
      "Gallery's corrections policy — how we handle factual errors in print and online, how to submit a correction, and our commitment to transparency.",
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <strong>Corrections</strong></nav>` +
      `<h1>Corrections policy</h1>` +
      `<p>Gallery is committed to getting the facts right. When we don't, we correct errors promptly and transparently. This page explains how.</p>` +

      `<h2>What counts as a correction</h2>` +
      `<p>A correction is a change to a Gallery article that fixes a factual error — a wrong name, date, price, address, attribution, figure, or quote. Changes that don't alter meaning (typo fixes, style tweaks, broken links) are made silently.</p>` +

      `<h2>How to submit a correction</h2>` +
      `<p>Email <a href="mailto:editorial@gallery.je">editorial@gallery.je</a> with:</p>` +
      `<ul>` +
      `<li>The URL of the article (and the issue number if it was in print)</li>` +
      `<li>The specific claim you believe is incorrect</li>` +
      `<li>What you believe the correct information is, with sources where possible</li>` +
      `<li>Your name and relationship to the subject (we don't publish this, but it helps us assess the request)</li>` +
      `</ul>` +
      `<p>We aim to acknowledge every corrections email within two working days and to decide on the correction within five.</p>` +

      `<h2>How corrections appear</h2>` +
      `<p>Online: the article is updated in place, the <code>dateModified</code> timestamp is advanced, and a dated correction note is added either inline or at the foot of the article explaining what changed. We never silently alter a factual claim without noting that it was changed.</p>` +
      `<p>Print: a correction is run in the next available print issue under "Corrections" at the front of the magazine.</p>` +

      `<h2>Retractions</h2>` +
      `<p>In rare cases where an article is fundamentally in error or should not have been published, we retract it. Retracted articles are replaced with a brief notice that records what the original piece claimed, what we got wrong, and when the retraction was made. The original URL continues to resolve so links in search results and third-party citations don't break.</p>` +

      `<h2>Right of reply</h2>` +
      `<p>If you are the subject of an article that contains claims you dispute, a correction is one option; we also offer a right-of-reply statement that we publish alongside the original article. See the <a href="/editorial-standards">editorial standards</a> page for details.</p>` +

      `<h2>Record of corrections</h2>` +
      `<p>Gallery keeps an internal corrections log going back to 2024. We are happy to share relevant entries on request to journalists or academics studying local media.</p>` +

      `<h2>Contact</h2>` +
      `<p>All corrections enquiries: <a href="mailto:editorial@gallery.je">editorial@gallery.je</a></p>`,
    jsonLd: [
      {
        "@context": "https://schema.org",
        "@type": ["WebPage", "CreativeWork"],
        name: "Corrections policy",
        url: `${origin}/corrections`,
        about: { "@id": `${origin}/#organization` },
        description:
          "Gallery's corrections policy: how to submit a correction, how corrections appear online and in print, retractions, and right of reply.",
      },
      buildBreadcrumbLd(origin, [
        { name: "Corrections", url: `${origin}/corrections` },
      ]),
    ],
    type: "website",
  };
}

function resolveContact(_req: Request, origin: string): RouteMeta {
  return {
    title: "Contact Gallery",
    description:
      "Contact Gallery Magazine — editorial, advertising, corrections and general enquiries. Published by Factory Publishing Ltd in St Helier, Jersey.",
    bodyHtml:
      `<h1>Contact Gallery</h1>` +
      `<p>Gallery Magazine is published by Factory Publishing Ltd, St Helier, Jersey, Channel Islands.</p>` +
      `<h2>Editorial</h2>` +
      `<p>Story ideas, press releases, corrections and general editorial enquiries:<br>` +
      `<a href="mailto:editorial@gallery.je">editorial@gallery.je</a></p>` +
      `<h2>Advertising</h2>` +
      `<p>Display advertising, sponsored features, media pack requests and rate-card enquiries:<br>` +
      `<a href="mailto:advertising@gallery.je">advertising@gallery.je</a><br>` +
      `See the <a href="/media-pack">media pack</a> for formats and audience details.</p>` +
      `<h2>Privacy + takedowns</h2>` +
      `<p>Data-protection requests and content-takedown enquiries:<br>` +
      `<a href="mailto:privacy@gallery.je">privacy@gallery.je</a></p>` +
      `<h2>Address</h2>` +
      `<p>Factory Publishing Ltd<br>St Helier<br>Jersey JE1<br>Channel Islands</p>` +
      `<h2>On the web</h2>` +
      `<ul>` +
      `<li><a href="https://www.instagram.com/gallery_mag/">Instagram @gallery_mag</a></li>` +
      `<li><a href="https://www.facebook.com/gallerymagjsy">Facebook /gallerymagjsy</a></li>` +
      `<li><a href="https://www.linkedin.com/company/gallery-magazine-jersey/">LinkedIn /gallery-magazine-jersey</a></li>` +
      `</ul>`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      url: `${origin}/contact`,
      mainEntity: { "@id": `${origin}/#organization` },
    },
    type: "website",
  };
}

function resolveAbout(_req: Request, origin: string): RouteMeta {
  return {
    title: "About Gallery",
    description:
      "About Gallery — Jersey's life and style magazine, in print since 2004. Our mission, editorial coverage and contact details.",
    bodyHtml:
      `<h1>About Gallery</h1>` +
      `<p>Gallery is Jersey's leading life and style magazine, in print since 2004. For more than two decades we've documented the Channel Islands' people, places, fashion, culture, hospitality, business, and events — the stories that make Jersey home.</p>` +
      `<p>Published bimonthly in print and continuously online at <a href="${origin}">${SITE_DOMAIN}</a>, every issue reaches thousands of readers across Jersey and Guernsey, as well as our growing international audience of Channel Islanders abroad.</p>` +
      `<h2>Editorial coverage</h2>` +
      `<p>Our regular sections include fashion shoots, cover features and profiles, long-form interviews with island figures, culture + arts previews, hospitality reviews, events coverage and paparazzi galleries from the island's biggest social events, plus business and property reporting.</p>` +
      `<h2>Get in touch</h2>` +
      `<p>Editorial: <a href="mailto:editorial@gallery.je">editorial@gallery.je</a><br>` +
      `Advertising: <a href="/media-pack">media pack + rate card</a><br>` +
      `Contributors: <a href="/authors">meet our writers and photographers</a></p>`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      url: `${origin}/about`,
      mainEntity: { "@id": `${origin}/#organization` },
    },
    type: "website",
  };
}

function resolveMediaPack(_req: Request, _origin: string): RouteMeta {
  return {
    title: "Advertise with Gallery",
    description:
      "Advertising opportunities in Gallery Magazine — Jersey's leading life and style publication. Rate card, readership demographics and media pack.",
    bodyHtml:
      `<h1>Advertise with Gallery</h1>` +
      `<p>Gallery is Jersey's most-read lifestyle title, reaching the island's affluent readership through both the print magazine and the gallery.je website.</p>` +
      `<p>Our advertisers include luxury retailers, finance and professional services, property, hospitality, motor, jewellery, fashion, wellness and cultural organisations across Jersey and the Channel Islands.</p>` +
      `<h2>Formats available</h2>` +
      `<ul>` +
      `<li>Full-page, half-page and spread display ads in print</li>` +
      `<li>Sponsored editorial features + advertorial</li>` +
      `<li>Gift-guide inclusions and seasonal placements</li>` +
      `<li>Event coverage and paparazzi sponsorship</li>` +
      `<li>Online placements on gallery.je</li>` +
      `</ul>` +
      `<p>To discuss a campaign, email <a href="mailto:advertising@gallery.je">advertising@gallery.je</a>.</p>`,
    type: "website",
  };
}

function resolveDevelopers(_req: Request, origin: string): RouteMeta {
  return {
    title: "Gallery Magazine API, MCP server & SDK — Developer docs",
    description:
      "Public developer API, remote MCP server and npm SDK for Gallery Magazine (gallery.je). Read-only JSON, OpenAPI 3.1 spec, Model Context Protocol endpoint, WebMCP, agent-ready discovery documents — all free, no auth, no sign-up.",
    keywords:
      "Gallery Magazine API, Gallery Magazine developers, Gallery Magazine MCP, Gallery MCP server, Jersey magazine API, gallery.je API, gallery-magazine SDK, Model Context Protocol magazine, agent-ready news API",
    bodyHtml:
      `<h1>Gallery Magazine API, MCP server &amp; developer tools</h1>` +
      `<p>Gallery exposes a public, read-only JSON API covering every published article, author, category, topic and print issue since 2004, plus a remote Model Context Protocol (MCP) server, a WebMCP tool surface, and an npm SDK with a CLI. No authentication, no rate caps beyond "be a good citizen", no sign-up. Pick any endpoint and start fetching.</p>` +
      `<h2>Quickstart</h2>` +
      `<pre><code>curl ${origin}/api/articles?limit=5</code></pre>` +
      `<p>Every endpoint returns JSON. The full endpoint catalogue is in machine-readable form at <a href="/.well-known/api-catalog"><code>/.well-known/api-catalog</code></a> (RFC 9727 linkset) and the service description is at <a href="/api/openapi.json"><code>/api/openapi.json</code></a> (OpenAPI 3.1).</p>` +
      `<h2>Authentication</h2>` +
      `<p>None required for public reads. See <a href="/auth.md"><code>/auth.md</code></a> for the full WorkOS <code>auth.md</code>-shaped walkthrough. Protected-resource metadata is published at <a href="/.well-known/oauth-protected-resource"><code>/.well-known/oauth-protected-resource</code></a> (RFC 9728) and declares no authorization servers.</p>` +
      `<h2>SDK + CLI</h2>` +
      `<p>The official JavaScript SDK is published on npm:</p>` +
      `<pre><code>npm install gallery-magazine</code></pre>` +
      `<pre><code>import { GalleryClient } from "gallery-magazine";\n\nconst gallery = new GalleryClient();\nconst { articles } = await gallery.listArticles({ limit: 10 });\nfor (const a of articles) console.log(a.title);</code></pre>` +
      `<p>The same package installs a <code>gallery</code> CLI:</p>` +
      `<pre><code>npx gallery list-articles\nnpx gallery get-article into-the-blue\nnpx gallery list-topics</code></pre>` +
      `<p>Source: <a href="https://github.com/factoryjersey/Gallery/tree/main/sdk">factoryjersey/Gallery, sdk/</a>.</p>` +
      `<h2>Endpoints</h2>` +
      `<ul>` +
      `<li><code>GET /api/articles</code> — paginated article index (query: <code>limit</code>, <code>offset</code>, <code>status</code>, <code>categoryId</code>)</li>` +
      `<li><code>GET /api/articles/featured</code> — pinned / featured articles</li>` +
      `<li><code>GET /api/articles/:slug</code> — one article with author, category and tags</li>` +
      `<li><code>GET /api/categories</code> — editorial sections</li>` +
      `<li><code>GET /api/topics</code> — topic hubs (tags with 3+ articles)</li>` +
      `<li><code>GET /api/topic/:slug</code> — one topic with its articles</li>` +
      `<li><code>GET /api/authors</code> and <code>/api/authors/directory</code> — author listings</li>` +
      `<li><code>GET /api/authors/by-slug/:slug</code> — one author profile</li>` +
      `<li><code>GET /api/sitemap</code> — JSON sitemap</li>` +
      `</ul>` +
      `<h2>Content formats</h2>` +
      `<ul>` +
      `<li><strong>HTML</strong> — standard rendered pages at <code>/article/:slug</code>, <code>/category/:slug</code>, etc.</li>` +
      `<li><strong>Markdown</strong> — every article has a <code>.md</code> twin at <code>/article/:slug.md</code>; the home index is at <code>/index.md</code>; trust pages (<code>/about.md</code>, <code>/contact.md</code>, <code>/masthead.md</code>, <code>/editorial-standards.md</code>, <code>/corrections.md</code>) are served similarly. Agents sending <code>Accept: text/markdown</code> or identifying as <code>Claude-User</code> / <code>ChatGPT-User</code> / <code>PerplexityBot</code> get markdown by content negotiation.</li>` +
      `<li><strong>JSON</strong> — everything under <code>/api/</code>.</li>` +
      `<li><strong>RSS 2.0</strong> — full-content feed at <code>/rss.xml</code>; per-category feeds at <code>/feeds/:slug.rss</code>.</li>` +
      `<li><strong>XML sitemap</strong> — <code>/sitemap.xml</code> (full), <code>/news-sitemap.xml</code> (rolling 48h Google News).</li>` +
      `</ul>` +
      `<h2>Rate limits and etiquette</h2>` +
      `<p>No hard per-IP cap, but please: cache aggressively, respect <code>Cache-Control</code> headers, and start large harvests from <code>/sitemap.xml</code> rather than crawling breadth-first. For bulk downstream use, prefer the RSS feed with <code>content:encoded</code> bodies over scraping HTML.</p>` +
      `<h2>Model Context Protocol (remote agents)</h2>` +
      `<p>Gallery runs a public remote MCP server at <a href="/mcp"><code>POST ${origin}/mcp</code></a> using the Streamable HTTP transport. Stateless, no auth. Discovery document at <a href="/.well-known/mcp"><code>/.well-known/mcp</code></a>. From Claude Desktop or an SDK:</p>` +
      `<pre><code>{\n  "mcpServers": {\n    "gallery": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "${origin}/mcp"]\n    }\n  }\n}</code></pre>` +
      `<p>The server exposes the same ten tools as the WebMCP surface and the npm SDK — <code>list_articles</code>, <code>get_article</code>, <code>list_topics</code>, <code>get_topic</code>, and friends.</p>` +
      `<h2>WebMCP (in-page agents)</h2>` +
      `<p>Browser-side agents can invoke Gallery's API as structured tools via the draft Web Model Context Protocol. Every page registers a tool surface on <code>navigator.modelContext</code>, <code>document.modelContext</code> and <code>window.webmcp</code> once the SPA boots; the declarative manifest is at <a href="/webmcp.json"><code>/webmcp.json</code></a> and discoverable from every page head via <code>&lt;link rel="webmcp"&gt;</code>. Tools: <code>list_articles</code>, <code>get_article</code>, <code>list_featured_articles</code>, <code>list_categories</code>, <code>list_topics</code>, <code>get_topic</code>, <code>list_authors</code>, <code>list_author_directory</code>, <code>get_author</code>, <code>get_current_issue</code>.</p>` +
      `<pre><code>// in-page agent example\nconst { tools, callTool } = navigator.modelContext;\nconst latest = await callTool("list_articles", { limit: 5 });</code></pre>` +
      `<h2>Discovery</h2>` +
      `<ul>` +
      `<li><a href="/AGENTS.md"><code>/AGENTS.md</code></a> — agent guidance</li>` +
      `<li><a href="/llms.txt"><code>/llms.txt</code></a> — LLM-friendly index</li>` +
      `<li><a href="/.well-known/ard.json"><code>/.well-known/ard.json</code></a> — ARD v0.91</li>` +
      `<li><a href="/.well-known/agent-card.json"><code>/.well-known/agent-card.json</code></a></li>` +
      `<li><a href="/.well-known/agent-skills/index.json"><code>/.well-known/agent-skills/index.json</code></a></li>` +
      `<li><a href="/webmcp.json"><code>/webmcp.json</code></a> — WebMCP manifest</li>` +
      `<li><a href="/.well-known/mcp"><code>/.well-known/mcp</code></a> — remote MCP server discovery</li>` +
      `</ul>` +
      `<h2>Support</h2>` +
      `<p>Developer or integration questions: <a href="mailto:editorial@gallery.je">editorial@gallery.je</a>. Bug reports on the SDK: via the GitHub repo linked above.</p>`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "WebAPI",
      name: "Gallery Magazine Public API",
      url: `${origin}/developers`,
      description: "Public read-only JSON API for Gallery Magazine (gallery.je).",
      documentation: `${origin}/api/openapi.json`,
      provider: { "@type": "NewsMediaOrganization", name: "Gallery", url: origin },
    },
    type: "website",
  };
}

function resolvePrivacy(_req: Request, _origin: string): RouteMeta {
  return {
    title: "Privacy Policy",
    description:
      "Gallery Magazine privacy policy — how we collect, use and protect personal data on gallery.je in accordance with the Data Protection (Jersey) Law 2018 and the UK GDPR.",
    bodyHtml:
      `<h1>Privacy Policy</h1>` +
      `<p>Gallery Magazine (operated by Factory Publishing Ltd, Jersey) takes your privacy seriously. This policy explains what information we collect when you visit gallery.je, how we use it, and your rights under the Data Protection (Jersey) Law 2018 and the UK GDPR.</p>` +
      `<h2>Information we collect</h2>` +
      `<p>We collect basic technical information (IP address, browser type, pages visited) via Google Analytics for the purpose of understanding how readers use the site. We don't sell or share personal data with third parties for marketing.</p>` +
      `<h2>Cookies</h2>` +
      `<p>We use essential cookies to make the site work and analytics cookies to understand usage. See our <a href="/cookies">Cookie Policy</a> for details.</p>` +
      `<h2>Your rights</h2>` +
      `<p>You have the right to access, correct or delete any personal data we hold about you. Email <a href="mailto:privacy@gallery.je">privacy@gallery.je</a> to exercise any of these rights.</p>`,
    type: "website",
  };
}

function resolveTerms(_req: Request, _origin: string): RouteMeta {
  return {
    title: "Terms of Service",
    description:
      "Terms of service for Gallery Magazine's website at gallery.je — the terms under which you may read, share and use content from the site.",
    bodyHtml:
      `<h1>Terms of Service</h1>` +
      `<p>By accessing gallery.je you agree to these terms. Gallery Magazine is published by Factory Publishing Ltd, Jersey.</p>` +
      `<h2>Content ownership</h2>` +
      `<p>All editorial content, photography and design on gallery.je is copyright Gallery Magazine and its contributors. You may read, link to and share articles with attribution. Republication without permission is not permitted.</p>` +
      `<h2>User-contributed content</h2>` +
      `<p>By submitting material to Gallery (letters, photographs, comments or event listings) you grant us a non-exclusive licence to publish it in print and online with attribution.</p>` +
      `<h2>Liability</h2>` +
      `<p>Articles reflect their authors' views at the time of writing. Gallery does not accept liability for decisions made on the basis of information in features. Advertised prices and offers are the advertiser's responsibility.</p>`,
    type: "website",
  };
}

function resolveCookies(_req: Request, _origin: string): RouteMeta {
  return {
    title: "Cookie Policy",
    description:
      "Gallery Magazine cookie policy — the cookies we use on gallery.je, what each one does, and how to manage or disable them.",
    bodyHtml:
      `<h1>Cookie Policy</h1>` +
      `<p>This policy explains the cookies used on gallery.je and how you can control them.</p>` +
      `<h2>Essential cookies</h2>` +
      `<p>We use a small number of essential cookies to keep the site working — remembering your preferences and keeping admin sessions secure. These cannot be disabled.</p>` +
      `<h2>Analytics cookies</h2>` +
      `<p>We use Google Analytics 4 to understand how readers use gallery.je. Analytics cookies collect anonymised usage data (pages visited, time on site, referral source) and help us improve the editorial experience.</p>` +
      `<h2>Managing cookies</h2>` +
      `<p>You can control or delete cookies via your browser settings. Blocking analytics cookies doesn't affect site functionality; blocking essential cookies may cause parts of the site not to work as expected.</p>` +
      `<p>Full details on data handling are in our <a href="/privacy">Privacy Policy</a>.</p>`,
    type: "website",
  };
}

function resolveAdmin(_req: Request, _origin: string): RouteMeta {
  // Admin UI — don't expose body content, don't index. The SPA renders
  // the sign-in / dashboard client-side as usual.
  return {
    title: "Admin — Gallery",
    description: "Gallery Magazine admin.",
    bodyHtml: `<p>Loading admin…</p>`,
    type: "website",
    skipChrome: true,
    // noindex hint handled below via a special head insertion
  };
}

function resolveSitemapPage(_req: Request, _origin: string): RouteMeta {
  return {
    title: "Sitemap",
    description:
      "Site map for gallery.je — an index of Gallery Magazine's sections, archive and reference pages.",
    bodyHtml:
      `<h1>Gallery sitemap</h1>` +
      `<p>An index of all the main sections on gallery.je. Machine-readable versions are available at <a href="/sitemap.xml">/sitemap.xml</a> (XML) and <a href="/llms.txt">/llms.txt</a> (LLM-friendly).</p>` +
      `<h2>Main sections</h2>` +
      `<ul>` +
      `<li><a href="/current-issue">Current Issue</a></li>` +
      `<li><a href="/archive">Back Issues Archive</a></li>` +
      `<li><a href="/authors">Contributors</a></li>` +
      `<li><a href="/about">About Gallery</a></li>` +
      `<li><a href="/media-pack">Advertise with Gallery</a></li>` +
      `</ul>` +
      `<h2>Legal</h2>` +
      `<ul>` +
      `<li><a href="/privacy">Privacy Policy</a></li>` +
      `<li><a href="/terms">Terms of Service</a></li>` +
      `<li><a href="/cookies">Cookie Policy</a></li>` +
      `</ul>`,
    type: "website",
  };
}

// ---------- 404 body ----------

function buildNotFoundMeta(req: Request, _origin: string): RouteMeta {
  return {
    title: "Page not found",
    description: "The page you asked for doesn't exist on gallery.je. Try the sitemap or browse categories.",
    bodyHtml:
      `<h1>Page not found</h1>` +
      `<p>We couldn't find the page at <code>${esc(req.originalUrl)}</code>. It may have moved, been retired, or never existed on gallery.je.</p>` +
      `<h2>Try one of these</h2>` +
      `<ul>` +
      `<li><a href="/">Gallery home</a></li>` +
      `<li><a href="/current-issue">Current issue</a></li>` +
      `<li><a href="/archive">Back issues</a></li>` +
      `<li><a href="/sitemap.xml">Full sitemap</a></li>` +
      `<li><a href="/llms.txt">LLM index (llms.txt)</a></li>` +
      `</ul>`,
    status: 404,
    type: "website",
  };
}

// ---------- registration ----------

interface SeoRouterOptions {
  mode: "dev" | "prod";
  vite?: ViteDevServer;
}

async function sendHtml(
  mode: "dev" | "prod",
  vite: ViteDevServer | undefined,
  req: Request,
  res: Response,
  meta: RouteMeta,
  noindex = false,
): Promise<void> {
  const origin = originOf(req);
  const pathname = req.originalUrl.split("?")[0];
  let template = await loadTemplate(mode);
  let head = buildHeadBlock(meta, origin, pathname);
  if (noindex) {
    head += `\n    <meta name="robots" content="noindex,nofollow" data-ssr="1">`;
  }
  template = injectIntoHead(template, head);
  if (meta.bodyHtml) {
    const chrome = meta.skipChrome ? undefined : await buildSiteChrome();
    template = injectIntoBody(template, meta.bodyHtml, chrome);
  }
  if (mode === "dev" && vite) {
    template = await vite.transformIndexHtml(req.originalUrl, template);
  }
  res
    .status(meta.status || 200)
    .setHeader("Content-Type", "text/html; charset=utf-8")
    .end(template);
}

export function registerSeoRoutes(app: Express, opts: SeoRouterOptions): void {
  const { mode, vite } = opts;

  const routes: Array<[string, Handler, { noindex?: boolean }?]> = [
    ["/", (req, origin) => resolveHome(req, origin)],
    ["/about", (req, origin) => Promise.resolve(resolveAbout(req, origin))],
    ["/contact", (req, origin) => Promise.resolve(resolveContact(req, origin))],
    ["/masthead", resolveMasthead],
    ["/editorial-standards", (req, origin) => Promise.resolve(resolveEditorialStandards(req, origin))],
    ["/corrections", (req, origin) => Promise.resolve(resolveCorrections(req, origin))],
    ["/media-pack", (req, origin) => Promise.resolve(resolveMediaPack(req, origin))],
    ["/developers", (req, origin) => Promise.resolve(resolveDevelopers(req, origin))],
    ["/archive", resolveArchive],
    ["/current-issue", resolveCurrentIssue],
    ["/privacy", (req, origin) => Promise.resolve(resolvePrivacy(req, origin))],
    ["/terms", (req, origin) => Promise.resolve(resolveTerms(req, origin))],
    ["/cookies", (req, origin) => Promise.resolve(resolveCookies(req, origin))],
    ["/sitemap", (req, origin) => Promise.resolve(resolveSitemapPage(req, origin))],
    ["/authors", resolveAuthorsList],
    ["/contributors", resolveAuthorsList],
    ["/article/:slug", resolveArticle],
    ["/category/:slug", resolveCategory],
    ["/topics", resolveTopics],
    ["/topic/:slug", resolveTopic],
    ["/author/:slug", resolveAuthorPage],
    ["/contributor/:slug", resolveContributorPage],
    ["/admin", (req, origin) => Promise.resolve(resolveAdmin(req, origin)), { noindex: true }],
    ["/admin/*", (req, origin) => Promise.resolve(resolveAdmin(req, origin)), { noindex: true }],
  ];

  for (const [p, handler, opts2] of routes) {
    app.get(p, async (req, res, next) => {
      try {
        const origin = originOf(req);
        const meta = await handler(req, origin);
        if (!meta) return next();
        await sendHtml(mode, vite, req, res, meta, opts2?.noindex);
      } catch (err) {
        console.error(`[seo-ssr] ${p} failed: ${(err as any)?.message || err}`);
        next();
      }
    });
  }
}

/**
 * Catch-all 404 handler. Install AFTER express.static / vite.middlewares
 * so real files + known routes take precedence. Any GET for HTML that
 * reaches this far is a genuine not-found — return a real 404 with a
 * helpful body instead of the 200 SPA shell that orank and search
 * engines correctly flag as a soft-404 anti-pattern.
 */
export function registerNotFoundHandler(app: Express, opts: SeoRouterOptions): void {
  const { mode, vite } = opts;
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (res.headersSent) return next();
    const accept = (req.get("accept") || "").toLowerCase();
    const origin = originOf(req);
    // Agent-friendly 404: when the client explicitly accepts markdown,
    // return a markdown body with a helpful message + discovery links.
    // ORANK's agent-friendly-404 check needs the 404 status AND a
    // Markdown body ≥ 20 chars with a link.
    if (accept.includes("text/markdown")) {
      const path = req.originalUrl || req.url || "/";
      const body =
        `---\n` +
        `title: "Not Found"\n` +
        `status: 404\n` +
        `---\n\n` +
        `# Not Found\n\n` +
        `No page at \`${path}\` on Gallery (${origin}). The URL may be out of date, or the content may have been moved.\n\n` +
        `## Try instead\n\n` +
        `- [Site index](${origin}/sitemap.xml) — every live article URL\n` +
        `- [Topics](${origin}/topics) — subject-level hubs\n` +
        `- [Latest articles (markdown)](${origin}/index.md)\n` +
        `- [LLM site index](${origin}/llms.txt)\n` +
        `- [Agent guidance](${origin}/AGENTS.md)\n`;
      return res
        .status(404)
        .set("Content-Type", "text/markdown; charset=utf-8")
        .set("Vary", "Accept")
        .end(body);
    }
    if (!accept.includes("text/html") && !accept.includes("*/*")) {
      return res.status(404).type("text/plain").end("Not Found");
    }
    try {
      await sendHtml(mode, vite, req, res, buildNotFoundMeta(req, origin));
    } catch {
      res.status(404).type("text/plain").end("Not Found");
    }
  });
}

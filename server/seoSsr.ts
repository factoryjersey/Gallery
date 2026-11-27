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
} from "@shared/schema";
import { and, eq, desc, sql, isNotNull } from "drizzle-orm";
import type { ArticleWithDetails } from "@shared/schema";

const SITE_NAME = "Gallery";
const SITE_DOMAIN = "gallery.je";
const DEFAULT_LOGO = "/gallery-logo.png";
const DEFAULT_OG_IMAGE = "/gallery-logo.png";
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
  tags?: string[];
  mdAlternate?: string; // URL of the markdown twin, when available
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
  tags.push(`<link rel="canonical" href="${attr(url)}" data-ssr="1">`);
  if (meta.mdAlternate) {
    tags.push(
      `<link rel="alternate" type="text/markdown" href="${attr(meta.mdAlternate)}" data-ssr="1">`,
    );
  }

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
  html = html.replace(/<title>[\s\S]*?<\/title>\s*/i, "");
  html = html.replace(/<meta\s+name=["']description["'][^>]*>\s*/i, "");
  const injection = `<!-- ssr:seo-start -->\n    ${metaBlock}\n    <!-- ssr:seo-end -->\n  `;
  if (/<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, injection + "</head>");
  } else {
    html = html.replace(/<body/i, injection + "<body");
  }
  return html;
}

function injectIntoBody(template: string, bodyHtml: string): string {
  if (!bodyHtml) return template;
  // Replace the empty <div id="root"></div> with one carrying content.
  // React's createRoot().render() replaces the children on mount, so
  // this is only visible to crawlers + the first ~100ms before React
  // paints.
  return template.replace(
    /<div id="root">\s*<\/div>/i,
    `<div id="root"><div data-ssr-fallback="1" style="font-family:Georgia,serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6;color:#333">${bodyHtml}</div></div>`,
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
    jsonLd: [buildOrganizationLd(origin), buildWebSiteLd(origin)],
    bodyHtml,
    mdAlternate: `${origin}/index.md`,
    type: "website",
  };
}

async function resolveArticle(req: Request, origin: string): Promise<RouteMeta | null> {
  const slug = req.params.slug;
  if (!slug) return null;
  const article = await storage.getArticleBySlug(slug);
  if (!article || article.status !== "published") return null;
  const canonical = `${origin}/article/${slug}`;
  const image = article.featuredImage || article.splashImage || `${origin}${DEFAULT_LOGO}`;
  const published = article.publishedAt ? new Date(article.publishedAt as any).toISOString() : undefined;
  const updated = article.updatedAt ? new Date(article.updatedAt as any).toISOString() : undefined;
  const authorName = article.author?.name || undefined;
  const authorSlug = article.author?.slug || undefined;
  const section = article.category?.name || undefined;
  const tagNames = (article.tags || []).map((t: any) => t?.name).filter(Boolean) as string[];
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
    image: article.featuredImage ? [article.featuredImage] : undefined,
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
  };

  const byline = authorName ? `By ${esc(authorName)}` : "";
  const dateLine = published
    ? new Date(published).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" })
    : "";
  const standfirst = article.excerpt ? `<p><em>${esc(article.excerpt)}</em></p>` : "";
  const bodyHtml =
    `<article>` +
    `<header><p style="font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">${section ? esc(section) : "Article"}</p>` +
    `<h1>${esc(article.title)}</h1>` +
    `<p style="color:#666">${byline}${byline && dateLine ? " · " : ""}${dateLine}</p></header>` +
    standfirst +
    (article.content || "") +
    `</article>`;

  return {
    title: article.title,
    description: trimDesc(rawDesc),
    canonical,
    image,
    jsonLd: newsArticle,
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
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${cat.name} — Gallery`,
      url: `${origin}/category/${cat.slug}`,
      isPartOf: { "@id": `${origin}/#website` },
      about: { "@type": "Thing", name: cat.name },
    },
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
  const listHtml = artRows.length
    ? `<ul>${artRows.map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`).join("")}</ul>`
    : `<p>No published articles yet.</p>`;
  const bio = (author.bio as string | null) || "";
  const descText = bio
    ? trimDesc(bio)
    : `${author.name}, writer for Gallery Magazine — Jersey's life and style publication since 2004.`;
  return {
    title: `${author.name}`,
    description: descText,
    image: (author.photoUrl as string | null) || undefined,
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <a href="/authors">Contributors</a> / <strong>${esc(author.name)}</strong></nav>` +
      `<h1>${esc(author.name)}</h1>` +
      (bio ? `<p>${esc(bio)}</p>` : `<p>${esc(descText)}</p>`) +
      `<h2>Published articles</h2>` +
      listHtml,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: author.name,
      url: `${origin}/author/${author.slug}`,
      image: author.photoUrl || undefined,
      description: bio || undefined,
      jobTitle: "Writer",
      worksFor: { "@id": `${origin}/#organization` },
    },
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
  const listHtml = artRows.length
    ? `<ul>${artRows.map((a) => `<li><a href="/article/${esc(a.slug)}">${esc(a.title)}</a></li>`).join("")}</ul>`
    : `<p>No credited articles yet.</p>`;
  const bio = (c.bio as string | null) || "";
  const role = (c.defaultRole as string | null) || "Contributor";
  const descText = bio
    ? trimDesc(bio)
    : `${c.name}, ${role.toLowerCase()} for Gallery Magazine — Jersey's life and style publication since 2004.`;
  return {
    title: `${c.name}`,
    description: descText,
    image: (c.photoUrl as string | null) || undefined,
    bodyHtml:
      `<nav style="font-size:12px;color:#888;letter-spacing:.1em;text-transform:uppercase"><a href="/">Home</a> / <a href="/authors">Contributors</a> / <strong>${esc(c.name)}</strong></nav>` +
      `<h1>${esc(c.name)}</h1>` +
      `<p style="color:#666">${esc(role)}</p>` +
      (bio ? `<p>${esc(bio)}</p>` : `<p>${esc(descText)}</p>`) +
      `<h2>Credited work</h2>` +
      listHtml,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Person",
      name: c.name,
      url: `${origin}/contributor/${c.slug}`,
      image: c.photoUrl || undefined,
      description: bio || undefined,
      jobTitle: role,
      worksFor: { "@id": `${origin}/#organization` },
    },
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
  if (meta.bodyHtml) template = injectIntoBody(template, meta.bodyHtml);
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
    ["/media-pack", (req, origin) => Promise.resolve(resolveMediaPack(req, origin))],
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
    const accept = req.get("accept") || "";
    if (!accept.includes("text/html") && !accept.includes("*/*")) {
      return res.status(404).type("text/plain").end("Not Found");
    }
    try {
      const origin = originOf(req);
      await sendHtml(mode, vite, req, res, buildNotFoundMeta(req, origin));
    } catch {
      res.status(404).type("text/plain").end("Not Found");
    }
  });
}

// 301 redirects from legacy WordPress URLs to the current article
// slugs. The WP → new-site migration preserved `articles.wp_data`
// (containing the original full URL as `originalLink`) and
// `articles.wp_id`, so there's enough information to translate any
// inbound link that external sites still point at into the current
// canonical URL. That reclaims the accumulated link equity that
// otherwise 404s on arrival.
//
// Two lookup paths are supported:
//   1. Path match — a request like `/some-old-slug/` is matched
//      against the pathname of each stored originalLink. This covers
//      permalinks, which are what most external backlinks use.
//   2. `?p=<id>` querystring on `/` — WordPress's legacy
//      numeric-post-id form, e.g. `gallery.je/?p=12345`. Looks up
//      via `articles.wp_id`.
//
// The lookup maps are built once at startup (a few hundred KB in
// RAM for ~3k articles) so each request is a Map.get(), not a DB
// query. If the editor publishes new articles later, a restart
// refreshes the map; stale cache is harmless since new articles
// don't have legacy URLs anyway.

import type { Request, Response, NextFunction } from "express";
import { db } from "./db";
import { articles } from "@shared/schema";
import { sql } from "drizzle-orm";

// Normalize a URL pathname for map lookups:
//   - lowercase (WordPress permalinks are case-insensitive at the OS
//     level; some old backlinks have mixed casing)
//   - strip trailing slashes
//   - collapse repeated slashes
//   - ensure a single leading slash
function normalizePath(p: string): string {
  let out = (p || "/").toLowerCase().replace(/\/+/g, "/");
  if (out.length > 1 && out.endsWith("/")) out = out.slice(0, -1);
  if (!out.startsWith("/")) out = "/" + out;
  return out;
}

// Paths that belong to the current site's own routes — we must NOT
// redirect requests for these, even if an old WordPress URL happens
// to collide. The SPA router / existing Express handlers are the
// source of truth for these paths; the WP map silently excludes
// anything matching this list at init time.
const RESERVED_PATH_PREFIXES = [
  "/api/",
  "/admin",
  "/article/",
  "/category/",
  "/author/",
  "/contributor/",
  "/issue/",
  "/current-issue",
  "/archive",
  "/about",
  "/media-pack",
  "/privacy",
  "/terms",
  "/cookies",
  "/sitemap",
  "/authors",
  "/contributors",
  "/objects/",
  "/assets/",
  "/wp-content/", // legacy image paths — handled by other routes
  "/__mockup",
];

function isReservedPath(path: string): boolean {
  const p = path.toLowerCase();
  for (const prefix of RESERVED_PATH_PREFIXES) {
    if (p === prefix || p.startsWith(prefix)) return true;
  }
  return false;
}

// Populated by initWpRedirects() on server boot.
const pathToSlug = new Map<string, string>();
const wpIdToSlug = new Map<number, string>();
let initialized = false;

/**
 * Load the WordPress → current-slug lookup maps from the DB. Safe to
 * call multiple times — subsequent calls replace the in-memory maps
 * with fresh data. Errors log but don't throw: the middleware will
 * simply skip until the next successful load.
 */
export async function initWpRedirects(): Promise<void> {
  try {
    const rows = await db
      .select({
        slug: articles.slug,
        wpId: articles.wpId,
        // JSON extraction: `originalLink` lives inside wp_data
        originalLink: sql<string | null>`${articles.wpData}->>'originalLink'`,
      })
      .from(articles)
      .where(sql`${articles.wpId} IS NOT NULL OR ${articles.wpData} IS NOT NULL`);

    const nextPathMap = new Map<string, string>();
    const nextIdMap = new Map<number, string>();
    let pathCollisions = 0;

    for (const r of rows) {
      if (r.wpId) nextIdMap.set(r.wpId, r.slug);
      if (r.originalLink) {
        let parsed: URL | null = null;
        try { parsed = new URL(r.originalLink); } catch { continue; }
        const path = normalizePath(parsed.pathname);
        if (isReservedPath(path)) {
          pathCollisions++;
          continue;
        }
        // Don't overwrite an existing entry — first-wins keeps the
        // oldest article's claim on a given URL stable. Two articles
        // with the same old URL would be a WP-side anomaly anyway.
        if (!nextPathMap.has(path)) nextPathMap.set(path, r.slug);
      }
    }

    // Swap atomically so request handlers see a consistent map.
    // forEach avoids the Map-iterator / downlevelIteration tsconfig
    // issue — same effect as `for (const [k,v] of map)`.
    pathToSlug.clear();
    nextPathMap.forEach((v, k) => pathToSlug.set(k, v));
    wpIdToSlug.clear();
    nextIdMap.forEach((v, k) => wpIdToSlug.set(k, v));
    initialized = true;

    console.log(
      `[wp-redirects] loaded ${pathToSlug.size} path mappings, ` +
      `${wpIdToSlug.size} wp_id mappings` +
      (pathCollisions > 0 ? ` (${pathCollisions} skipped — would collide with reserved route)` : ""),
    );
  } catch (err: any) {
    console.error(`[wp-redirects] init failed: ${err?.message || err}`);
  }
}

/**
 * Express middleware: on GET requests whose path matches a known
 * WordPress permalink (or `/?p=<id>`), 301 redirect to the current
 * canonical article URL. Non-matching requests pass through
 * unchanged so the SPA router / 404 behaviour isn't affected.
 *
 * Install AFTER all API routes (so the real handlers get first
 * refusal) but BEFORE the SPA catch-all (so a WP URL that looks
 * like a 404 to the SPA gets redirected before the generic shell
 * renders).
 */
export function wpRedirectMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Only GET/HEAD — redirects on POST/PUT/DELETE are semantically
    // wrong and would break form submissions aimed at legacy paths
    // (which shouldn't exist, but defensive).
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (!initialized) return next();

    const path = req.path;

    // Fast path: `/?p=12345` — WordPress's numeric-post-id form.
    // Preserved as its own branch because it lives at the site root
    // and wouldn't match the pathname map.
    if (path === "/" && typeof req.query.p === "string") {
      const wpId = parseInt(req.query.p, 10);
      if (!isNaN(wpId)) {
        const slug = wpIdToSlug.get(wpId);
        if (slug) {
          res.setHeader("X-WP-Redirect", "wp-id");
          return res.redirect(301, `/article/${slug}`);
        }
      }
      return next();
    }

    // Skip known-routed paths so we never hijack a current URL.
    if (isReservedPath(path)) return next();

    const slug = pathToSlug.get(normalizePath(path));
    if (slug) {
      res.setHeader("X-WP-Redirect", "pathname");
      return res.redirect(301, `/article/${slug}`);
    }

    next();
  };
}

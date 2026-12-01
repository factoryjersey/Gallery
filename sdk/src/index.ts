// gallery-magazine — official SDK for the Gallery Magazine public API.
//
// Gallery is Jersey's life and style magazine, in print since 2004. The
// public API under https://gallery.je/api is read-only and requires no
// authentication. This client wraps every public endpoint in a typed
// method and leaves transport to the global `fetch`.
//
// Quickstart:
//
//   import { GalleryClient } from "gallery-magazine";
//
//   const gallery = new GalleryClient();
//   const { articles } = await gallery.listArticles({ limit: 10 });
//   for (const a of articles) console.log(a.title);

export const GALLERY_ORIGIN = "https://gallery.je";

export interface GalleryClientOptions {
  /** Base URL. Defaults to the production origin. */
  baseUrl?: string;
  /** Override the fetch implementation. Defaults to the global one. */
  fetch?: typeof globalThis.fetch;
  /** Extra headers to send with every request. */
  headers?: Record<string, string>;
}

export interface ListArticlesOptions {
  limit?: number;
  offset?: number;
  status?: "published" | "draft";
  categoryId?: string;
}

/**
 * The shapes below are deliberately minimal — every public endpoint
 * returns additional fields and may grow more over time. Callers can
 * narrow with their own types; these are the stable load-bearing keys.
 */
export interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: string;
  featuredImage?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
  authorId?: string | null;
  categoryId?: string | null;
  [key: string]: unknown;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  parentId?: string | null;
  [key: string]: unknown;
}

export interface Topic {
  slug: string;
  name: string;
  articleCount: number;
}

export interface Author {
  id: string;
  slug: string;
  name: string;
  bio?: string | null;
  photoUrl?: string | null;
  avatar?: string | null;
  defaultRole?: string | null;
  [key: string]: unknown;
}

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
  hasMore?: boolean;
  [key: string]: unknown;
}

export class GalleryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message: string) {
    super(message);
    this.name = "GalleryApiError";
    this.status = status;
    this.body = body;
  }
}

export class GalleryClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;

  constructor(options: GalleryClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? GALLERY_ORIGIN).replace(/\/$/, "");
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    if (!this.fetchImpl) {
      throw new Error(
        "GalleryClient: no fetch implementation. Pass one in options.fetch or run on Node 18+.",
      );
    }
    this.headers = {
      Accept: "application/json",
      "User-Agent": "gallery-magazine-sdk/0.1",
      ...options.headers,
    };
  }

  private async get<T>(path: string): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const res = await this.fetchImpl(url, { headers: this.headers });
    if (!res.ok) {
      let body: unknown = null;
      try {
        body = await res.json();
      } catch {
        try {
          body = await res.text();
        } catch {
          /* ignore */
        }
      }
      throw new GalleryApiError(res.status, body, `GET ${path} → HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  /** Paginated article index. */
  listArticles(options: ListArticlesOptions = {}): Promise<{ articles: Article[]; pagination?: Pagination }> {
    const q = new URLSearchParams();
    if (options.limit != null) q.set("limit", String(options.limit));
    if (options.offset != null) q.set("offset", String(options.offset));
    if (options.status) q.set("status", options.status);
    if (options.categoryId) q.set("categoryId", options.categoryId);
    const suffix = q.toString() ? `?${q}` : "";
    return this.get(`/api/articles${suffix}`);
  }

  /** Pinned / featured articles for the home surface. */
  listFeaturedArticles(): Promise<{ articles: Article[] }> {
    return this.get(`/api/articles/featured`);
  }

  /** Fetch a single article by slug (returns author, category, tags). */
  getArticle(slug: string): Promise<Article> {
    return this.get(`/api/articles/${encodeURIComponent(slug)}`);
  }

  /** Editorial categories (top-level sections). */
  listCategories(): Promise<{ categories: Category[] }> {
    return this.get(`/api/categories`);
  }

  /** Topic hubs — tags with 3+ published articles. */
  listTopics(): Promise<{ topics: Topic[] }> {
    return this.get(`/api/topics`);
  }

  /** One topic with its articles. */
  getTopic(slug: string): Promise<{ topic: { slug: string; name: string }; articles: Article[] }> {
    return this.get(`/api/topic/${encodeURIComponent(slug)}`);
  }

  /** All authors on the system. */
  listAuthors(): Promise<{ authors: Author[] }> {
    return this.get(`/api/authors`);
  }

  /** Public author directory (with article counts + category breakdown). */
  listAuthorDirectory(): Promise<{ authors: Author[] }> {
    return this.get(`/api/authors/directory`);
  }

  /** One author profile by slug. */
  getAuthor(slug: string): Promise<Author> {
    return this.get(`/api/authors/by-slug/${encodeURIComponent(slug)}`);
  }

  /** JSON sitemap — categories, articles, authors, issues, topics. */
  getSitemap(): Promise<unknown> {
    return this.get(`/api/sitemap`);
  }
}

export default GalleryClient;

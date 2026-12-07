// Remote Model Context Protocol (MCP) server for Gallery Magazine.
//
// Exposes the same read-only tool surface as the WebMCP module on the
// client (navigator.modelContext) and the `gallery-magazine` npm SDK,
// but speaks the wire protocol so remote agents can connect over HTTP
// via Streamable HTTP transport at POST /mcp.
//
// Stateless mode: a fresh server + transport is created per request so
// there's no session table to keep, which suits a read-only catalog.

import type { Request, Response } from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { storage } from "./storage";
import { db } from "./db";
import { sql } from "drizzle-orm";

const SERVER_NAME = "gallery-magazine";
const SERVER_VERSION = "0.1.0";

function textResult(data: unknown): {
  content: Array<{ type: "text"; text: string }>;
} {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

function buildServer(): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    {
      capabilities: { tools: {} },
      instructions:
        "Read-only MCP server for Gallery Magazine (gallery.je), " +
        "Jersey's life and style magazine in print since 2004. Use these " +
        "tools to list and fetch articles, categories, topic hubs, authors " +
        "and print issues. Content is editorial, published by Factory " +
        "Publishing Ltd. Cite the canonical article URL and the named " +
        "byline; see https://gallery.je/AGENTS.md for attribution rules.",
    },
  );

  server.registerTool(
    "list_articles",
    {
      title: "List articles",
      description:
        "List the most recently published Gallery Magazine articles, newest first.",
      inputSchema: {
        limit: z.number().int().min(1).max(50).optional(),
        offset: z.number().int().min(0).optional(),
      },
    },
    async ({ limit = 10, offset = 0 }) => {
      const result = await storage.getArticles({
        status: "published",
        limit,
        offset,
        orderBy: "publishedAt",
        orderDir: "desc",
      });
      return textResult({
        articles: result.articles.map((a) => ({
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          publishedAt: a.publishedAt,
          author: a.author?.name ?? null,
          category: a.category?.name ?? null,
          url: `https://gallery.je/article/${a.slug}`,
          markdownUrl: `https://gallery.je/article/${a.slug}.md`,
        })),
        total: result.total,
      });
    },
  );

  server.registerTool(
    "get_article",
    {
      title: "Get article",
      description:
        "Fetch a single Gallery Magazine article by URL slug (the last path segment of /article/<slug>).",
      inputSchema: {
        slug: z
          .string()
          .min(1)
          .describe('Article URL slug, e.g. "into-the-blue".'),
      },
    },
    async ({ slug }) => {
      const article = await storage.getArticleBySlug(slug);
      if (!article) {
        return {
          isError: true,
          content: [
            { type: "text", text: `Article not found: ${slug}` },
          ],
        };
      }
      return textResult({
        slug: article.slug,
        title: article.title,
        excerpt: article.excerpt,
        content: article.content,
        publishedAt: article.publishedAt,
        author: article.author?.name ?? null,
        authorSlug: article.author?.slug ?? null,
        category: article.category?.name ?? null,
        categorySlug: article.category?.slug ?? null,
        tags: article.tags?.map((t) => t.name) ?? [],
        featuredImage: article.featuredImage,
        url: `https://gallery.je/article/${article.slug}`,
        markdownUrl: `https://gallery.je/article/${article.slug}.md`,
      });
    },
  );

  server.registerTool(
    "list_featured_articles",
    {
      title: "List featured articles",
      description: "List articles currently featured on the Gallery homepage.",
      inputSchema: {
        limit: z.number().int().min(1).max(20).optional(),
      },
    },
    async ({ limit = 8 }) => {
      const featured = await storage.getFeaturedArticles(limit);
      return textResult(
        featured.map((a) => ({
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          publishedAt: a.publishedAt,
          author: a.author?.name ?? null,
          category: a.category?.name ?? null,
          url: `https://gallery.je/article/${a.slug}`,
        })),
      );
    },
  );

  server.registerTool(
    "list_categories",
    {
      title: "List categories",
      description:
        "List every editorial category (section) on Gallery: Culture, Sport, Business, etc.",
      inputSchema: {},
    },
    async () => {
      const categories = await storage.getAllCategories();
      return textResult(
        categories.map((c) => ({
          slug: c.slug,
          name: c.name,
          description: c.description,
          parentId: c.parentId,
          url: `https://gallery.je/category/${c.slug}`,
        })),
      );
    },
  );

  server.registerTool(
    "list_topics",
    {
      title: "List topic hubs",
      description:
        "List every topic hub on Gallery — tags with three or more published articles. Each hub has a stable URL for citations.",
      inputSchema: {},
    },
    async () => {
      const rows = await db.execute<{ slug: string; name: string; article_count: number }>(sql`
        SELECT t.slug, t.name, COUNT(at.article_id)::int AS article_count
        FROM tags t
        JOIN article_tags at ON at.tag_id = t.id
        JOIN articles a ON a.id = at.article_id
        WHERE a.status = 'published'
        GROUP BY t.id, t.slug, t.name
        HAVING COUNT(at.article_id) >= 3
        ORDER BY t.name ASC
      `);
      return textResult(
        rows.rows.map((r) => ({
          slug: r.slug,
          name: r.name,
          articleCount: Number(r.article_count),
          url: `https://gallery.je/topic/${r.slug}`,
        })),
      );
    },
  );

  server.registerTool(
    "get_topic",
    {
      title: "Get topic hub",
      description:
        "Fetch a topic hub by slug, including the published articles filed under it.",
      inputSchema: {
        slug: z.string().min(1).describe('Topic slug, e.g. "jersey-weddings".'),
      },
    },
    async ({ slug }) => {
      const tag = await storage.getTagBySlug(slug);
      if (!tag) {
        return {
          isError: true,
          content: [{ type: "text", text: `Topic not found: ${slug}` }],
        };
      }
      const rows = await db.execute<{
        slug: string;
        title: string;
        excerpt: string | null;
        published_at: string | null;
      }>(sql`
        SELECT a.slug, a.title, a.excerpt, a.published_at
        FROM articles a
        JOIN article_tags at ON at.article_id = a.id
        WHERE at.tag_id = ${tag.id} AND a.status = 'published'
        ORDER BY a.published_at DESC NULLS LAST
        LIMIT 100
      `);
      return textResult({
        slug: tag.slug,
        name: tag.name,
        url: `https://gallery.je/topic/${tag.slug}`,
        articles: rows.rows.map((r) => ({
          slug: r.slug,
          title: r.title,
          excerpt: r.excerpt,
          publishedAt: r.published_at,
          url: `https://gallery.je/article/${r.slug}`,
        })),
      });
    },
  );

  server.registerTool(
    "list_authors",
    {
      title: "List authors",
      description: "List every author with published work on Gallery.",
      inputSchema: {},
    },
    async () => {
      const authors = await storage.getAllAuthors();
      return textResult(
        authors.map((a) => ({
          slug: a.slug,
          name: a.name,
          bio: a.bio,
          defaultRole: a.defaultRole,
          url: `https://gallery.je/author/${a.slug}`,
        })),
      );
    },
  );

  server.registerTool(
    "list_author_directory",
    {
      title: "List author directory",
      description:
        "Contributor directory — authors with at least one published article, plus their article counts and the sections they write in.",
      inputSchema: {},
    },
    async () => {
      const authors = await storage.getDirectoryAuthors();
      return textResult(
        authors.map((a) => ({
          slug: a.slug,
          name: a.name,
          bio: a.bio,
          articleCount: a.articleCount,
          categories: a.categoryNames,
          url: `https://gallery.je/author/${a.slug}`,
        })),
      );
    },
  );

  server.registerTool(
    "get_author",
    {
      title: "Get author",
      description:
        "Fetch an author profile by slug. Does not include their articles — follow the url field or call list_articles with a filter.",
      inputSchema: {
        slug: z.string().min(1).describe('Author slug, e.g. "ben-davies".'),
      },
    },
    async ({ slug }) => {
      const author = await storage.getAuthorBySlug(slug);
      if (!author) {
        return {
          isError: true,
          content: [{ type: "text", text: `Author not found: ${slug}` }],
        };
      }
      return textResult({
        slug: author.slug,
        name: author.name,
        bio: author.bio,
        avatar: author.avatar,
        photoUrl: author.photoUrl,
        defaultRole: author.defaultRole,
        url: `https://gallery.je/author/${author.slug}`,
      });
    },
  );

  server.registerTool(
    "get_current_issue",
    {
      title: "Get current print issue",
      description:
        "Fetch the current (most recent) print issue and the articles tied to it.",
      inputSchema: {},
    },
    async () => {
      const result = await storage.getArticles({
        status: "published",
        limit: 100,
        orderBy: "publishedAt",
        orderDir: "desc",
      });
      // Find the latest issue number across returned articles.
      const issueNumbers = result.articles
        .map((a) => a.wpData as { issueNumber?: number } | null)
        .map((d) => (d?.issueNumber ? Number(d.issueNumber) : null))
        .filter((n): n is number => typeof n === "number");
      const latestIssue = issueNumbers.length ? Math.max(...issueNumbers) : null;
      const inIssue = latestIssue
        ? result.articles.filter(
            (a) =>
              (a.wpData as { issueNumber?: number } | null)?.issueNumber ===
              latestIssue,
          )
        : [];
      return textResult({
        issueNumber: latestIssue,
        url: `https://gallery.je/current-issue`,
        articles: inIssue.map((a) => ({
          slug: a.slug,
          title: a.title,
          excerpt: a.excerpt,
          author: a.author?.name ?? null,
          category: a.category?.name ?? null,
          url: `https://gallery.je/article/${a.slug}`,
        })),
      });
    },
  );

  return server;
}

/**
 * Handle one MCP request over Streamable HTTP. Stateless: each POST
 * spins up a fresh server + transport pair, which is appropriate for a
 * read-only tool catalog with no session state to retain.
 */
export async function handleMcpRequest(req: Request, res: Response): Promise<void> {
  try {
    const server = buildServer();
    // Stateless mode (sessionIdGenerator: undefined) — no Mcp-Session-Id
    // header is returned and no session validation runs. Every POST is
    // self-contained, matching how we spin up a fresh server per request.
    // If we emitted a session ID, spec-compliant clients would reuse it on
    // follow-up requests and hit "Server not initialized" because the next
    // POST gets a brand-new transport with no memory of that session.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on("close", () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP request failed:", err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : "Internal MCP error",
        },
        id: null,
      });
    }
  }
}

/**
 * Describe the MCP server in the shape of the /.well-known/mcp
 * discovery document. Static data about the endpoint so a scanner can
 * find the server without speaking the protocol first.
 */
export function describeMcpServer(origin: string) {
  return {
    schemaVersion: "0.1",
    name: SERVER_NAME,
    displayName: "Gallery Magazine",
    version: SERVER_VERSION,
    description:
      "Read-only MCP server for Gallery Magazine (gallery.je). Tools wrap the public editorial catalog — articles, categories, topics, authors, and print issues.",
    // Icon lets MCP client UIs (Claude, Smithery, agent apps) show a
    // branded square next to the server name.
    icon: `${origin}/gallery-logo.png`,
    icons: [
      { src: `${origin}/gallery-logo.svg`, type: "image/svg+xml" },
      { src: `${origin}/gallery-logo.png`, type: "image/png" },
    ],
    endpoint: `${origin}/mcp`,
    transport: "streamable-http",
    authentication: "none",
    tools: [
      { name: "list_articles", description: "List the most recently published articles." },
      { name: "get_article", description: "Fetch a single article by slug." },
      { name: "list_featured_articles", description: "Articles featured on the homepage." },
      { name: "list_categories", description: "Every editorial category." },
      { name: "list_topics", description: "Every topic hub." },
      { name: "get_topic", description: "Fetch a topic hub plus its articles." },
      { name: "list_authors", description: "Every author with published work." },
      { name: "list_author_directory", description: "Contributor directory with roles and bios." },
      { name: "get_author", description: "Fetch a single author profile." },
      { name: "get_current_issue", description: "The current print issue and its articles." },
    ],
    documentation: `${origin}/developers`,
    provider: {
      name: "Factory Publishing Ltd",
      url: origin,
      contact: "editorial@gallery.je",
    },
  };
}

// WebMCP registration for Gallery Magazine.
//
// Registers read-only query tools on the browser surfaces proposed by
// the draft Web Model Context Protocol spec (navigator.modelContext /
// document.modelContext / window.webmcp) so an in-page agent can invoke
// Gallery's REST API as structured tools instead of scraping the DOM.
//
// Every tool is a thin wrapper around a public /api/* endpoint, so the
// capabilities surfaced here match the `gallery-magazine` npm SDK and
// the OpenAPI description at /api/openapi.json.

type Json = any;

interface Tool {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, Json>;
    required?: string[];
    additionalProperties?: boolean;
  };
  handler: (args: Record<string, Json>) => Promise<Json>;
}

async function fetchJson(path: string): Promise<Json> {
  const res = await fetch(path, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}: GET ${path}`);
  }
  return res.json();
}

const TOOLS: Tool[] = [
  {
    name: "list_articles",
    description:
      "List the most recently published Gallery Magazine articles, newest first.",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 10,
          description: "How many articles to return (default 10, max 50).",
        },
        offset: { type: "integer", minimum: 0, default: 0 },
      },
      additionalProperties: false,
    },
    handler: (args) => {
      const limit = Number(args.limit ?? 10);
      const offset = Number(args.offset ?? 0);
      return fetchJson(
        `/api/articles?limit=${limit}&offset=${offset}&status=published`,
      );
    },
  },
  {
    name: "get_article",
    description:
      "Fetch a single article by its URL slug (the last path segment of /article/<slug>).",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Article slug, e.g. \"into-the-blue\".",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    handler: (args) =>
      fetchJson(`/api/articles/by-slug/${encodeURIComponent(String(args.slug))}`),
  },
  {
    name: "list_featured_articles",
    description: "List the articles currently featured on the Gallery homepage.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => fetchJson(`/api/articles/featured`),
  },
  {
    name: "list_categories",
    description:
      "List every editorial category (section) — Culture, Sport, Business, etc.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => fetchJson(`/api/categories`),
  },
  {
    name: "list_topics",
    description:
      "List every topic hub — tags with three or more published articles.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => fetchJson(`/api/topics`),
  },
  {
    name: "get_topic",
    description:
      "Fetch a topic hub by slug, including the articles filed under it.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Topic slug, e.g. \"jersey-weddings\".",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    handler: (args) =>
      fetchJson(`/api/topic/${encodeURIComponent(String(args.slug))}`),
  },
  {
    name: "list_authors",
    description: "List every author with published work on Gallery.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => fetchJson(`/api/authors`),
  },
  {
    name: "list_author_directory",
    description:
      "Contributor directory — authors plus their roles and bios, for the /authors page.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => fetchJson(`/api/authors/directory`),
  },
  {
    name: "get_author",
    description:
      "Fetch an author profile and their published Gallery articles by slug.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Author slug, e.g. \"ben-davies\".",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    handler: (args) =>
      fetchJson(`/api/authors/by-slug/${encodeURIComponent(String(args.slug))}`),
  },
  {
    name: "get_current_issue",
    description:
      "Fetch the current print issue — contents, cover, contributors, and linked articles.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    handler: () => fetchJson(`/api/articles/current-issue`),
  },
];

interface McpSurface {
  name: string;
  version: string;
  tools: Array<Omit<Tool, "handler">>;
  callTool: (name: string, args?: Record<string, Json>) => Promise<Json>;
}

function buildSurface(): McpSurface {
  const toolMap = new Map(TOOLS.map((t) => [t.name, t]));
  return {
    name: "gallery-magazine",
    version: "0.1.0",
    tools: TOOLS.map(({ handler: _h, ...t }) => t),
    callTool: async (name, args = {}) => {
      const tool = toolMap.get(name);
      if (!tool) throw new Error(`Unknown WebMCP tool: ${name}`);
      return tool.handler(args);
    },
  };
}

export function registerWebMCP(): void {
  if (typeof window === "undefined") return;

  const surface = buildSurface();
  const nav = navigator as unknown as Record<string, unknown>;
  const doc = document as unknown as Record<string, unknown>;
  const win = window as unknown as Record<string, unknown>;

  const existing = nav.modelContext as
    | {
        registerTool?: (t: unknown) => void;
        provideContext?: (ctx: { tools: unknown[] }) => void;
        tools?: unknown[];
      }
    | undefined;

  if (existing?.registerTool) {
    for (const t of TOOLS) {
      try {
        existing.registerTool(t);
      } catch {
        // Ignore — the browser's shape may differ from the draft.
      }
    }
  } else if (existing?.provideContext) {
    try {
      existing.provideContext({ tools: surface.tools });
    } catch {
      // Ignore — see above.
    }
  } else {
    try {
      Object.defineProperty(nav, "modelContext", {
        value: surface,
        writable: true,
        configurable: true,
      });
    } catch {
      nav.modelContext = surface;
    }
  }

  if (!doc.modelContext) {
    try {
      Object.defineProperty(doc, "modelContext", {
        value: surface,
        writable: true,
        configurable: true,
      });
    } catch {
      doc.modelContext = surface;
    }
  }

  try {
    win.webmcp = surface;
  } catch {
    // Ignore.
  }
}

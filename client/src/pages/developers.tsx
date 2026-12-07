import Header from "@/components/Header";
import Footer from "@/components/Footer";

const code = {
  display: "block",
  padding: "16px 20px",
  background: "#0f1116",
  color: "#e9eef7",
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  fontSize: 13,
  lineHeight: 1.6,
  borderRadius: 4,
  overflowX: "auto" as const,
  margin: "12px 0 24px",
};

const inlineCode = {
  background: "hsl(0 0% 94%)",
  padding: "2px 6px",
  borderRadius: 3,
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  fontSize: "0.92em",
};

const h2 = {
  fontFamily: "Georgia, serif",
  fontSize: 24,
  fontWeight: 400,
  margin: "40px 0 12px",
};

export default function Developers() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div
        className="w-full flex items-center justify-center text-center px-6"
        style={{
          minHeight: "clamp(220px, 32vw, 400px)",
          backgroundImage:
            "linear-gradient(rgba(80,30,120,0.55), rgba(80,30,120,0.55)), url('/media/gallery-collage.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center top",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div className="flex flex-col items-center">
          <div
            className="mb-4"
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: "rgba(255,255,255,0.75)",
            }}
          >
            Public read-only API
          </div>
          <h1
            style={{
              fontFamily: "Georgia, serif",
              fontSize: "clamp(28px, 5vw, 48px)",
              fontWeight: 400,
              color: "#fff",
              margin: 0,
            }}
          >
            Developer API &amp; MCP
          </h1>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{
          maxWidth: 740,
          padding: "56px 24px 96px",
          fontFamily: "Georgia, serif",
          fontSize: 17,
          lineHeight: 1.7,
          color: "#1f1f1f",
        }}
      >
        <p>
          Gallery exposes a public, read-only JSON API covering every published
          article, author, category, topic and print issue since 2004. No
          authentication, no sign-up, no rate caps beyond &ldquo;be a good
          citizen.&rdquo; Pick any endpoint and start fetching.
        </p>

        <h2 style={h2}>Quickstart</h2>
        <pre style={code}>
          <code>curl https://gallery.je/api/articles?limit=5</code>
        </pre>
        <p>
          Every endpoint returns JSON. The full endpoint catalogue is in
          machine-readable form at{" "}
          <a href="/.well-known/api-catalog">
            <code style={inlineCode}>/.well-known/api-catalog</code>
          </a>{" "}
          (RFC 9727 linkset) and the service description is at{" "}
          <a href="/api/openapi.json">
            <code style={inlineCode}>/api/openapi.json</code>
          </a>{" "}
          (OpenAPI 3.1).
        </p>

        <h2 style={h2}>Authentication</h2>
        <p>
          None required for public reads. See{" "}
          <a href="/auth.md">
            <code style={inlineCode}>/auth.md</code>
          </a>{" "}
          for the full WorkOS{" "}
          <code style={inlineCode}>auth.md</code>-shaped walkthrough.
          Protected-resource metadata is published at{" "}
          <a href="/.well-known/oauth-protected-resource">
            <code style={inlineCode}>/.well-known/oauth-protected-resource</code>
          </a>{" "}
          (RFC 9728) and declares no authorization servers.
        </p>

        <h2 style={h2}>SDK + CLI</h2>
        <p>The official JavaScript SDK is published on npm:</p>
        <pre style={code}>
          <code>npm install gallery-magazine</code>
        </pre>
        <pre style={code}>
          <code>{`import { GalleryClient } from "gallery-magazine";

const gallery = new GalleryClient();
const { articles } = await gallery.listArticles({ limit: 10 });
for (const a of articles) console.log(a.title);`}</code>
        </pre>
        <p>
          The same package installs a <code style={inlineCode}>gallery</code>{" "}
          CLI:
        </p>
        <pre style={code}>
          <code>{`npx gallery list-articles
npx gallery get-article into-the-blue
npx gallery list-topics`}</code>
        </pre>
        <p>
          Source:{" "}
          <a href="https://github.com/factoryjersey/Gallery/tree/main/sdk">
            factoryjersey/Gallery, sdk/
          </a>
          .
        </p>

        <h2 style={h2}>Endpoints</h2>
        <ul>
          <li>
            <code style={inlineCode}>GET /api/articles</code> — paginated
            article index (<code style={inlineCode}>limit</code>,{" "}
            <code style={inlineCode}>offset</code>,{" "}
            <code style={inlineCode}>status</code>,{" "}
            <code style={inlineCode}>categoryId</code>)
          </li>
          <li>
            <code style={inlineCode}>GET /api/articles/featured</code> — pinned
            articles
          </li>
          <li>
            <code style={inlineCode}>GET /api/articles/:slug</code> — one
            article with author, category and tags
          </li>
          <li>
            <code style={inlineCode}>GET /api/categories</code> — editorial
            sections
          </li>
          <li>
            <code style={inlineCode}>GET /api/topics</code> — topic hubs (tags
            with 3+ articles)
          </li>
          <li>
            <code style={inlineCode}>GET /api/topic/:slug</code> — one topic
            with its articles
          </li>
          <li>
            <code style={inlineCode}>GET /api/authors</code> and{" "}
            <code style={inlineCode}>/api/authors/directory</code> — author
            listings
          </li>
          <li>
            <code style={inlineCode}>GET /api/authors/by-slug/:slug</code> — one
            author profile
          </li>
          <li>
            <code style={inlineCode}>GET /api/sitemap</code> — JSON sitemap
          </li>
        </ul>

        <h2 style={h2}>Content formats</h2>
        <ul>
          <li>
            <strong>HTML</strong> — standard pages at{" "}
            <code style={inlineCode}>/article/:slug</code>,{" "}
            <code style={inlineCode}>/category/:slug</code>, etc.
          </li>
          <li>
            <strong>Markdown</strong> — every article has a{" "}
            <code style={inlineCode}>.md</code> twin. Agents sending{" "}
            <code style={inlineCode}>Accept: text/markdown</code> or identifying
            as <code style={inlineCode}>Claude-User</code> /{" "}
            <code style={inlineCode}>ChatGPT-User</code> /{" "}
            <code style={inlineCode}>PerplexityBot</code> get markdown by
            content negotiation.
          </li>
          <li>
            <strong>JSON</strong> — everything under{" "}
            <code style={inlineCode}>/api/</code>.
          </li>
          <li>
            <strong>RSS 2.0</strong> — full-content feed at{" "}
            <code style={inlineCode}>/rss.xml</code>; per-category at{" "}
            <code style={inlineCode}>/feeds/:slug.rss</code>.
          </li>
          <li>
            <strong>XML sitemap</strong> — <code style={inlineCode}>/sitemap.xml</code>,{" "}
            <code style={inlineCode}>/news-sitemap.xml</code>.
          </li>
        </ul>

        <h2 style={h2}>Rate limits and etiquette</h2>
        <p>
          No hard per-IP cap, but please: cache aggressively, respect{" "}
          <code style={inlineCode}>Cache-Control</code> headers, and start large
          harvests from <code style={inlineCode}>/sitemap.xml</code> rather than
          crawling breadth-first. For bulk downstream use, prefer the RSS feed
          with <code style={inlineCode}>content:encoded</code> bodies over
          scraping HTML.
        </p>

        <h2 style={h2}>Model Context Protocol (remote agents)</h2>
        <p>
          Gallery runs a public remote MCP server at{" "}
          <a href="/mcp">
            <code style={inlineCode}>POST https://gallery.je/mcp</code>
          </a>{" "}
          using the Streamable HTTP transport. Stateless, no auth. Discovery
          document at{" "}
          <a href="/.well-known/mcp">
            <code style={inlineCode}>/.well-known/mcp</code>
          </a>
          . From Claude Desktop or any MCP client:
        </p>
        <pre style={code}>
          {`{
  "mcpServers": {
    "gallery": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://gallery.je/mcp"]
    }
  }
}`}
        </pre>
        <p>
          The server exposes the same ten tools as the WebMCP surface and the
          npm SDK — <code style={inlineCode}>list_articles</code>,{" "}
          <code style={inlineCode}>get_article</code>,{" "}
          <code style={inlineCode}>list_topics</code>,{" "}
          <code style={inlineCode}>get_topic</code>, and friends.
        </p>

        <h2 style={h2}>WebMCP (in-page agents)</h2>
        <p>
          Browser-side agents can invoke Gallery's API as structured tools via
          the draft Web Model Context Protocol. Every page registers a tool
          surface on <code style={inlineCode}>navigator.modelContext</code>,{" "}
          <code style={inlineCode}>document.modelContext</code> and{" "}
          <code style={inlineCode}>window.webmcp</code> once the SPA boots; the
          declarative manifest is at{" "}
          <a href="/webmcp.json">
            <code style={inlineCode}>/webmcp.json</code>
          </a>{" "}
          and discoverable from every page head via{" "}
          <code style={inlineCode}>&lt;link rel="webmcp"&gt;</code>. Tools:{" "}
          <code style={inlineCode}>list_articles</code>,{" "}
          <code style={inlineCode}>get_article</code>,{" "}
          <code style={inlineCode}>list_featured_articles</code>,{" "}
          <code style={inlineCode}>list_categories</code>,{" "}
          <code style={inlineCode}>list_topics</code>,{" "}
          <code style={inlineCode}>get_topic</code>,{" "}
          <code style={inlineCode}>list_authors</code>,{" "}
          <code style={inlineCode}>list_author_directory</code>,{" "}
          <code style={inlineCode}>get_author</code>,{" "}
          <code style={inlineCode}>get_current_issue</code>.
        </p>
        <pre style={code}>
          {`// in-page agent example
const { tools, callTool } = navigator.modelContext;
const latest = await callTool("list_articles", { limit: 5 });`}
        </pre>

        <h2 style={h2}>Discovery</h2>
        <ul>
          <li>
            <a href="/AGENTS.md">
              <code style={inlineCode}>/AGENTS.md</code>
            </a>{" "}
            — agent guidance
          </li>
          <li>
            <a href="/llms.txt">
              <code style={inlineCode}>/llms.txt</code>
            </a>{" "}
            — LLM-friendly index
          </li>
          <li>
            <a href="/.well-known/ard.json">
              <code style={inlineCode}>/.well-known/ard.json</code>
            </a>{" "}
            — ARD v0.91
          </li>
          <li>
            <a href="/.well-known/agent-card.json">
              <code style={inlineCode}>/.well-known/agent-card.json</code>
            </a>
          </li>
          <li>
            <a href="/.well-known/agent-skills/index.json">
              <code style={inlineCode}>/.well-known/agent-skills/index.json</code>
            </a>
          </li>
          <li>
            <a href="/webmcp.json">
              <code style={inlineCode}>/webmcp.json</code>
            </a>{" "}
            — WebMCP manifest
          </li>
          <li>
            <a href="/.well-known/mcp">
              <code style={inlineCode}>/.well-known/mcp</code>
            </a>{" "}
            — remote MCP server discovery
          </li>
        </ul>

        <h2 style={h2}>Support</h2>
        <p>
          Developer or integration questions:{" "}
          <a href="mailto:editorial@gallery.je">editorial@gallery.je</a>. Bug
          reports on the SDK: via the GitHub repo linked above.
        </p>
      </main>

      <Footer />
    </div>
  );
}

import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { type Server } from "http";
import { registerSeoRoutes } from "./seoSsr";

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const { createServer: createViteServer, createLogger } = await import("vite");
  const { nanoid } = await import("nanoid");
  // Hide the path from esbuild's static analysis so it doesn't inline
  // vite.config.ts (which statically imports "vite") into the prod bundle.
  const viteConfigPath = "../vite.config";
  const viteConfig = (await import(viteConfigPath)).default;

  const viteLogger = createLogger();

  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  // SEO SSR — intercepts a few routes (/, /article/:slug) so crawlers
  // that don't run JS (ChatGPT, ClaudeBot, Bingbot, etc.) get real
  // per-URL meta tags + JSON-LD instead of the generic shell. Sits
  // AFTER vite.middlewares so its asset/HMR requests still take
  // precedence, and BEFORE the generic catch-all so matched routes
  // reach our handlers first. Falls through via next() for drafts
  // or missing articles.
  registerSeoRoutes(app, { mode: "dev", vite });
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // SEO SSR — must sit BEFORE express.static, otherwise express.static
  // resolves `/` to its built index.html before our injector can swap
  // in per-URL meta + JSON-LD. Asset paths (/assets/*, /gallery-logo.*,
  // /media/*) don't match our routes so they still fall through to
  // the static server below.
  registerSeoRoutes(app, { mode: "prod" });

  app.use(express.static(distPath));

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}

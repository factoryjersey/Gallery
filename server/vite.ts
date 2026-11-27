import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { type Server } from "http";
import { registerSeoRoutes, registerNotFoundHandler } from "./seoSsr";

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
  // SEO SSR — intercepts every routed SPA page so crawlers that don't
  // run JS (ChatGPT, ClaudeBot, Bingbot, etc.) get real per-URL meta +
  // JSON-LD + body content. Sits AFTER vite.middlewares so asset/HMR
  // requests still take precedence. Falls through via next() for drafts
  // or missing records.
  registerSeoRoutes(app, { mode: "dev", vite });
  // Any remaining GET is a genuine not-found — serve a real 404 with
  // body content instead of the SPA shell (soft-404 anti-pattern).
  registerNotFoundHandler(app, { mode: "dev", vite });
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

  // Any GET that reaches here is for a path that neither SEO SSR nor
  // express.static could satisfy — a genuine 404 as far as the SPA's
  // route table is concerned. Serve a real 404 with body content
  // instead of 200 + SPA shell (soft-404 anti-pattern).
  registerNotFoundHandler(app, { mode: "prod" });
}

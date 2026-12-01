#!/usr/bin/env node
// `gallery` — CLI wrapper around GalleryClient. Every subcommand prints
// JSON to stdout; errors to stderr with a non-zero exit code. Designed
// for `jq` pipelines and quick API exploration.

import { GalleryClient, GalleryApiError } from "./index.js";

const USAGE = `Gallery Magazine CLI — public read-only API for gallery.je

Usage: gallery <command> [args]

Commands:
  list-articles [--limit=N] [--category=ID]   Most-recent articles
  get-article <slug>                          One article with author + tags
  list-featured                               Pinned / featured articles
  list-categories                             Editorial sections
  list-topics                                 Topic hubs (tags with 3+ articles)
  get-topic <slug>                            One topic's articles
  list-authors                                All authors
  list-author-directory                       Authors with article counts
  get-author <slug>                           One author profile
  sitemap                                     Full JSON sitemap
  version                                     Print CLI version

Options:
  --base=<url>                                Override API base (default https://gallery.je)
  --limit=<n>                                 Pagination size
  --category=<id>                             Filter by category id

Each command prints JSON to stdout. Pipe to jq for exploration:
  gallery list-articles --limit=5 | jq '.articles[].title'
`;

const PKG_VERSION = "0.1.0";

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string> = {};
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) flags[m[1]] = m[2] ?? "true";
    else positional.push(a);
  }
  return { positional, flags };
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  const { positional, flags } = parseArgs(rest);
  const client = new GalleryClient({ baseUrl: flags.base });

  try {
    switch (cmd) {
      case "list-articles": {
        const out = await client.listArticles({
          limit: flags.limit ? Number(flags.limit) : undefined,
          categoryId: flags.category,
        });
        console.log(JSON.stringify(out, null, 2));
        break;
      }
      case "get-article": {
        if (!positional[0]) throw new Error("usage: gallery get-article <slug>");
        console.log(JSON.stringify(await client.getArticle(positional[0]), null, 2));
        break;
      }
      case "list-featured": {
        console.log(JSON.stringify(await client.listFeaturedArticles(), null, 2));
        break;
      }
      case "list-categories": {
        console.log(JSON.stringify(await client.listCategories(), null, 2));
        break;
      }
      case "list-topics": {
        console.log(JSON.stringify(await client.listTopics(), null, 2));
        break;
      }
      case "get-topic": {
        if (!positional[0]) throw new Error("usage: gallery get-topic <slug>");
        console.log(JSON.stringify(await client.getTopic(positional[0]), null, 2));
        break;
      }
      case "list-authors": {
        console.log(JSON.stringify(await client.listAuthors(), null, 2));
        break;
      }
      case "list-author-directory": {
        console.log(JSON.stringify(await client.listAuthorDirectory(), null, 2));
        break;
      }
      case "get-author": {
        if (!positional[0]) throw new Error("usage: gallery get-author <slug>");
        console.log(JSON.stringify(await client.getAuthor(positional[0]), null, 2));
        break;
      }
      case "sitemap": {
        console.log(JSON.stringify(await client.getSitemap(), null, 2));
        break;
      }
      case "version":
      case "--version":
      case "-v": {
        console.log(PKG_VERSION);
        break;
      }
      case undefined:
      case "help":
      case "--help":
      case "-h": {
        console.log(USAGE);
        break;
      }
      default: {
        console.error(`unknown command: ${cmd}\n`);
        console.error(USAGE);
        process.exit(2);
      }
    }
  } catch (err) {
    if (err instanceof GalleryApiError) {
      console.error(`gallery: ${err.message}`);
      if (err.body) console.error(JSON.stringify(err.body, null, 2));
    } else {
      console.error(`gallery: ${(err as Error).message || err}`);
    }
    process.exit(1);
  }
}

main();

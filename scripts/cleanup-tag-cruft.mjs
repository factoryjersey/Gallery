// Prune the tag table of WordPress-import cruft so /topics is a hub of
// real editorial subjects rather than a graveyard of leaked WP taxonomies.
//
// Three categories:
//
//   1. DELETE — tags that are not topics in any editorial sense:
//        - Numeric-only slugs (e.g. 203, 999, 2010, 9194) — import noise.
//        - Issue identifier slugs (g181 … g204) — issues already live at
//          /archive; they're a different axis, not a topic.
//        - Named WP cruft: features-1 (the catch-all "Features" column
//          every article got), uncategorized, featured, misc, intro,
//          contributing-writer, bd, add-new-tag.
//      The article_tags table cascades on tag delete, so article content
//      is untouched; only the (noisy) tag link disappears.
//
//   2. MERGE — duplicate pairs the WP import created from case or whitespace
//      variants, e.g. "community" + "Community" became community + community-2.
//      Keep the clean slug (no -2 suffix) as canonical, move every
//      article_tags row from the losing tag to it (skipping any article
//      that already carries the canonical, so no dup rows), then delete
//      the losing tag.
//
//   3. Nothing else. Person-name tags (leon-fleming, martin-flageul,
//      victor-hugo), section-vs-section overlaps (fashion vs fashion-beauty),
//      and column series (appetite, eye-spy, soapbox) are left for a
//      judgement-call pass later — this script is only the mechanical sweep.
//
// Flags:
//   --dry-run     preview only, no writes
//
// Usage:
//   railway run node scripts/cleanup-tag-cruft.mjs --dry-run
//   railway run node scripts/cleanup-tag-cruft.mjs

import pg from "pg";

const DRY_RUN = process.argv.includes("--dry-run");

const NAMED_CRUFT_SLUGS = [
  "features-1",
  "uncategorized",
  "featured",
  "misc",
  "intro",
  "contributing-writer",
  "bd",
  "add-new-tag",
];

// Loser slug → canonical slug. Picked so the canonical is the clean,
// LLM-citeable URL (no -2 suffix). Where neither is clean (travel-2 vs
// travel-features), keep the properly-cased name's slug.
const MERGES = [
  ["community-2", "community"],
  ["hardware-2", "hardware"],
  ["local-news-2", "local-news"],
  ["yocal-news-2", "yocal-news"],
  ["advocate-x-2", "advocate-x"],
  ["travel-2", "travel-features"],
];

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

// Resolve id + article count for a single slug. Returns null if the tag
// doesn't exist — safe for a re-run after a previous partial pass.
const lookup = async (slug) => {
  const { rows } = await db.query(
    `SELECT t.id, t.slug, t.name,
            (SELECT count(*)::int FROM article_tags WHERE tag_id = t.id) AS n
       FROM tags t WHERE t.slug = $1`,
    [slug],
  );
  return rows[0] || null;
};

// --- Collect everything we'll touch -------------------------------------

const { rows: numericRows } = await db.query(
  `SELECT id, slug, name,
          (SELECT count(*)::int FROM article_tags WHERE tag_id = t.id) AS n
     FROM tags t WHERE slug ~ '^[0-9]+$' ORDER BY slug`,
);

const { rows: issueIdRows } = await db.query(
  `SELECT id, slug, name,
          (SELECT count(*)::int FROM article_tags WHERE tag_id = t.id) AS n
     FROM tags t WHERE slug ~ '^g[0-9]+$' ORDER BY slug`,
);

const namedCruftRows = [];
for (const slug of NAMED_CRUFT_SLUGS) {
  const r = await lookup(slug);
  if (r) namedCruftRows.push(r);
}

const deleteRows = [...numericRows, ...issueIdRows, ...namedCruftRows];

// Merges — resolve both sides; refuse to merge if canonical is missing.
const mergePlans = [];
const mergeSkipped = [];
for (const [loserSlug, canonicalSlug] of MERGES) {
  const loser = await lookup(loserSlug);
  const canonical = await lookup(canonicalSlug);
  if (!loser) {
    mergeSkipped.push({ loserSlug, canonicalSlug, reason: "loser not found" });
    continue;
  }
  if (!canonical) {
    mergeSkipped.push({ loserSlug, canonicalSlug, reason: "canonical not found" });
    continue;
  }
  // Count the overlap — articles that already carry both tags. These
  // rows get dropped, not reassigned, so no duplicate pair is created.
  const { rows: ovRows } = await db.query(
    `SELECT count(*)::int AS n FROM article_tags al
       WHERE al.tag_id = $1
         AND EXISTS (SELECT 1 FROM article_tags ac
                      WHERE ac.tag_id = $2 AND ac.article_id = al.article_id)`,
    [loser.id, canonical.id],
  );
  const overlap = ovRows[0].n;
  mergePlans.push({ loser, canonical, overlap, netMoved: loser.n - overlap });
}

// --- Report -------------------------------------------------------------

console.log("=== Tag cleanup ===");
console.log(DRY_RUN ? "(dry run — no writes)" : "(LIVE)");
console.log();

console.log(`DELETE  (${deleteRows.length} tags)`);
for (const r of deleteRows) {
  console.log(`  ${r.slug.padEnd(28)} ${String(r.n).padStart(4)} link(s)  | ${r.name}`);
}
console.log();

console.log(`MERGE   (${mergePlans.length} pairs)`);
for (const m of mergePlans) {
  console.log(
    `  ${m.loser.slug.padEnd(20)} (${String(m.loser.n).padStart(3)}) ` +
      `→ ${m.canonical.slug.padEnd(20)} (${String(m.canonical.n).padStart(3)})  ` +
      `move ${m.netMoved}, overlap ${m.overlap}`,
  );
}
if (mergeSkipped.length) {
  console.log();
  console.log("merge skipped:");
  for (const s of mergeSkipped) {
    console.log(`  ${s.loserSlug} → ${s.canonicalSlug}  (${s.reason})`);
  }
}
console.log();

// --- Execute ------------------------------------------------------------

if (DRY_RUN) {
  console.log("Dry run — nothing written. Re-run without --dry-run to apply.");
  await db.end();
  process.exit(0);
}

await db.query("BEGIN");
try {
  // Merges first — safer to reassign before any deletes.
  for (const m of mergePlans) {
    // Drop the overlap rows on the losing tag (article already has both).
    await db.query(
      `DELETE FROM article_tags al
         WHERE al.tag_id = $1
           AND EXISTS (SELECT 1 FROM article_tags ac
                        WHERE ac.tag_id = $2 AND ac.article_id = al.article_id)`,
      [m.loser.id, m.canonical.id],
    );
    // Reassign the remaining rows.
    await db.query(
      `UPDATE article_tags SET tag_id = $1 WHERE tag_id = $2`,
      [m.canonical.id, m.loser.id],
    );
    // Drop the losing tag row. Any lingering article_tags cascades.
    await db.query(`DELETE FROM tags WHERE id = $1`, [m.loser.id]);
  }

  // Then the straight deletes. Cascade handles the article_tags rows.
  if (deleteRows.length) {
    await db.query(
      `DELETE FROM tags WHERE id = ANY($1::text[])`,
      [deleteRows.map((r) => r.id)],
    );
  }

  await db.query("COMMIT");
  console.log(
    `Done: deleted ${deleteRows.length} tag(s), merged ${mergePlans.length} pair(s).`,
  );
} catch (err) {
  await db.query("ROLLBACK");
  console.error("ROLLBACK:", err.message);
  process.exit(1);
}

await db.end();

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";

type TopicRow = { slug: string; name: string; articleCount: number };

export default function Topics() {
  const q = useQuery<{ topics: TopicRow[] }>({ queryKey: ["/api/topics"] });
  const topics = q.data?.topics ?? [];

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
            style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.16em", textTransform: "uppercase", color: "rgba(255,255,255,0.75)" }}
          >
            Browse Gallery
          </div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 400, color: "#fff", margin: 0 }}>
            Topics
          </h1>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{ maxWidth: 900, padding: "56px 24px 96px", fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.7, color: "#1f1f1f" }}
      >
        <p>
          Every subject Gallery has covered since 2004. A topic appears here once we have three or more published
          articles on it.
        </p>

        {q.isLoading ? (
          <p style={{ color: "#888" }}>Loading topics…</p>
        ) : topics.length === 0 ? (
          <p style={{ color: "#888" }}>No topics yet.</p>
        ) : (
          <ul
            style={{
              columns: "2",
              columnGap: 32,
              listStyle: "none",
              padding: 0,
              margin: "32px 0 0",
            }}
          >
            {topics.map((t) => (
              <li key={t.slug} style={{ breakInside: "avoid", marginBottom: 8 }}>
                <Link href={`/topic/${t.slug}`}>
                  <span style={{ color: "hsl(182 55% 36%)", textDecoration: "underline", cursor: "pointer" }}>
                    {t.name}
                  </span>
                </Link>
                <span style={{ color: "#888", fontSize: 14 }}> ({t.articleCount})</span>
              </li>
            ))}
          </ul>
        )}

        <p style={{ marginTop: 32, color: "#888", fontSize: 14 }}>
          {topics.length} topic{topics.length === 1 ? "" : "s"} · also browse by{" "}
          <Link href="/sitemap"><span style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>section</span></Link>, by{" "}
          <Link href="/authors"><span style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>author</span></Link> or by{" "}
          <Link href="/archive"><span style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>issue</span></Link>.
        </p>
      </main>

      <Footer />
    </div>
  );
}

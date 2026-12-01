import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Link, useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import LazyImage from "@/components/LazyImage";

type Tag = { id: string; slug: string; name: string };
type TopicArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  featuredImage: string | null;
  publishedAt: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  authorName: string | null;
  authorSlug: string | null;
};

export default function Topic() {
  const [, params] = useRoute("/topic/:slug");
  const slug = params?.slug;
  const q = useQuery<{ tag: Tag; articles: TopicArticle[] }>({
    queryKey: [`/api/topic/${slug}`],
    enabled: Boolean(slug),
  });

  const tag = q.data?.tag;
  const articles = q.data?.articles ?? [];

  if (q.isError) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="mx-auto" style={{ maxWidth: 760, padding: "80px 24px", fontFamily: "Georgia, serif" }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 32 }}>Topic not found</h1>
          <p>
            We don't have a topic page for <code>{slug}</code>.{" "}
            <Link href="/topics"><span style={linkStyle}>Browse all topics</span></Link>.
          </p>
        </main>
        <Footer />
      </div>
    );
  }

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
            Topic
          </div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 400, color: "#fff", margin: 0 }}>
            {tag?.name ?? (q.isLoading ? "Loading…" : slug)}
          </h1>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{ maxWidth: 920, padding: "56px 24px 96px", fontFamily: "Georgia, serif", color: "#1f1f1f" }}
      >
        <nav style={{ fontSize: 12, color: "#888", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 24 }}>
          <Link href="/"><span style={linkStyle}>Home</span></Link> ·{" "}
          <Link href="/topics"><span style={linkStyle}>Topics</span></Link> · <strong>{tag?.name ?? slug}</strong>
        </nav>

        {q.isLoading ? (
          <p style={{ color: "#888" }}>Loading articles…</p>
        ) : articles.length === 0 ? (
          <p style={{ color: "#888" }}>No published articles yet.</p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 28 }}>
            {articles.map((a) => (
              <article key={a.id} style={{ display: "flex", flexDirection: "column" }}>
                {a.featuredImage ? (
                  <Link href={`/article/${a.slug}`}>
                    <div style={{ aspectRatio: "4 / 3", overflow: "hidden", marginBottom: 12, cursor: "pointer", background: "#eee" }}>
                      <LazyImage
                        src={a.featuredImage}
                        alt={a.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </Link>
                ) : null}
                {a.categoryName ? (
                  <div style={{ fontFamily: "Arial, sans-serif", fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 36%)", marginBottom: 6 }}>
                    {a.categoryName}
                  </div>
                ) : null}
                <h2 style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 600, lineHeight: 1.3, margin: "0 0 8px" }}>
                  <Link href={`/article/${a.slug}`}>
                    <span style={{ cursor: "pointer", color: "#1f1f1f" }}>{a.title}</span>
                  </Link>
                </h2>
                {a.excerpt ? (
                  <p style={{ fontSize: 15, lineHeight: 1.5, color: "#555", margin: 0 }}>{a.excerpt}</p>
                ) : null}
                <div style={{ fontSize: 12, color: "#888", marginTop: 10 }}>
                  {a.authorName ? (a.authorSlug ? (
                    <Link href={`/author/${a.authorSlug}`}><span style={linkStyle}>{a.authorName}</span></Link>
                  ) : a.authorName) : null}
                  {a.publishedAt ? (
                    <>
                      {a.authorName ? " · " : ""}
                      {new Date(a.publishedAt).toLocaleDateString("en-GB", { year: "numeric", month: "long" })}
                    </>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

const linkStyle: React.CSSProperties = {
  color: "hsl(182 55% 36%)",
  textDecoration: "underline",
  cursor: "pointer",
};

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

interface Author {
  id: string;
  name: string;
  slug: string | null;
  bio: string | null;
  defaultRole: string | null;
  photoUrl: string | null;
}

interface Contributor {
  id: string;
  name: string;
  slug: string | null;
  bio: string | null;
  defaultRole: string | null;
  photoUrl: string | null;
}

export default function Masthead() {
  const authorsQ = useQuery<Author[]>({ queryKey: ["/api/authors"] });
  const contribsQ = useQuery<Contributor[]>({ queryKey: ["/api/contributors"] });

  const editorial = (authorsQ.data ?? [])
    .filter((a) => a.defaultRole === "Editorial" && a.slug)
    .sort((a, b) => a.name.localeCompare(b.name));
  const team = (contribsQ.data ?? [])
    .filter((c) => c.defaultRole && c.slug)
    .sort((a, b) => a.name.localeCompare(b.name));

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
            The team
          </div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 400, color: "#fff", margin: 0 }}>
            Gallery masthead
          </h1>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{ maxWidth: 820, padding: "56px 24px 96px", fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.7, color: "#1f1f1f" }}
      >
        <p>
          The team behind Gallery Magazine. Published by <strong>Factory Publishing Ltd</strong> in St Helier, Jersey,
          since 2004.
        </p>

        <h2 style={h2Style}>Editorial</h2>
        {editorial.length > 0 ? (
          <ul style={{ ...ulStyle, listStyle: "none", paddingLeft: 0 }}>
            {editorial.map((a) => (
              <li key={a.id} style={{ display: "flex", gap: 16, marginBottom: 20, alignItems: "flex-start" }}>
                {a.photoUrl ? (
                  <img
                    src={a.photoUrl}
                    alt={a.name}
                    style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover", flex: "none" }}
                  />
                ) : null}
                <div>
                  <Link href={`/author/${a.slug}`}>
                    <strong style={{ cursor: "pointer" }}>{a.name}</strong>
                  </Link>
                  {a.defaultRole ? <span style={{ color: "#888" }}>, {a.defaultRole}</span> : null}
                  {a.bio ? <div style={{ marginTop: 4, color: "#555", fontSize: 16 }}>{a.bio}</div> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ color: "#888" }}>
            Editorial team listings coming soon — see <Link href="/authors"><span style={linkStyle}>all contributors</span></Link>.
          </p>
        )}

        {team.length > 0 ? (
          <>
            <h2 style={h2Style}>Regular contributors</h2>
            <ul style={{ ...ulStyle, columns: 2, columnGap: 32 }}>
              {team.map((c) => (
                <li key={c.id} style={{ breakInside: "avoid", marginBottom: 6 }}>
                  <Link href={`/contributor/${c.slug}`}>
                    <span style={linkStyle}>{c.name}</span>
                  </Link>
                  {c.defaultRole ? <span style={{ color: "#888" }}> — {c.defaultRole}</span> : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <h2 style={h2Style}>Publisher</h2>
        <p style={{ margin: 0 }}>
          <strong>Factory Publishing Ltd</strong>
          <br />
          St Helier, Jersey, Channel Islands
          <br />
          Founded 2004
          <br />
          <a href="mailto:editorial@gallery.je" style={linkStyle}>editorial@gallery.je</a>
        </p>

        <h2 style={h2Style}>Editorial policies</h2>
        <ul style={ulStyle}>
          <li><Link href="/editorial-standards"><span style={linkStyle}>Editorial standards + ethics</span></Link></li>
          <li><Link href="/corrections"><span style={linkStyle}>Corrections policy</span></Link></li>
          <li><Link href="/about"><span style={linkStyle}>About Gallery</span></Link></li>
          <li><Link href="/contact"><span style={linkStyle}>Contact</span></Link></li>
        </ul>
      </main>

      <Footer />
    </div>
  );
}

const h2Style: React.CSSProperties = {
  fontFamily: "Georgia, serif",
  fontSize: 24,
  margin: "36px 0 12px",
};
const ulStyle: React.CSSProperties = {
  margin: "0 0 16px",
  paddingLeft: 24,
};
const linkStyle: React.CSSProperties = {
  color: "hsl(182 55% 36%)",
  textDecoration: "underline",
};

import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function Corrections() {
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
            Getting it right
          </div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 400, color: "#fff", margin: 0 }}>
            Corrections policy
          </h1>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{ maxWidth: 740, padding: "56px 24px 96px", fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.7, color: "#1f1f1f" }}
      >
        <p>
          Gallery is committed to getting the facts right. When we don't, we correct errors promptly and transparently.
          This page explains how.
        </p>

        <h2 style={h2Style}>What counts as a correction</h2>
        <p>
          A correction is a change to a Gallery article that fixes a factual error — a wrong name, date, price,
          address, attribution, figure, or quote. Changes that don't alter meaning (typo fixes, style tweaks, broken
          links) are made silently.
        </p>

        <h2 style={h2Style}>How to submit a correction</h2>
        <p>
          Email <a href="mailto:editorial@gallery.je" style={linkStyle}>editorial@gallery.je</a> with:
        </p>
        <ul style={ulStyle}>
          <li>The URL of the article (and the issue number if it was in print)</li>
          <li>The specific claim you believe is incorrect</li>
          <li>What you believe the correct information is, with sources where possible</li>
          <li>Your name and relationship to the subject (we don't publish this, but it helps us assess the request)</li>
        </ul>
        <p>
          We aim to acknowledge every corrections email within two working days and to decide on the correction within
          five.
        </p>

        <h2 style={h2Style}>How corrections appear</h2>
        <p>
          <strong>Online:</strong> the article is updated in place, the <code>dateModified</code> timestamp is advanced,
          and a dated correction note is added either inline or at the foot of the article explaining what changed. We
          never silently alter a factual claim without noting that it was changed.
        </p>
        <p>
          <strong>Print:</strong> a correction is run in the next available print issue under "Corrections" at the
          front of the magazine.
        </p>

        <h2 style={h2Style}>Retractions</h2>
        <p>
          In rare cases where an article is fundamentally in error or should not have been published, we retract it.
          Retracted articles are replaced with a brief notice that records what the original piece claimed, what we got
          wrong, and when the retraction was made. The original URL continues to resolve so links in search results and
          third-party citations don't break.
        </p>

        <h2 style={h2Style}>Right of reply</h2>
        <p>
          If you are the subject of an article that contains claims you dispute, a correction is one option; we also
          offer a right-of-reply statement that we publish alongside the original article. See the{" "}
          <a href="/editorial-standards" style={linkStyle}>editorial standards</a> page for details.
        </p>

        <h2 style={h2Style}>Record of corrections</h2>
        <p>
          Gallery keeps an internal corrections log going back to 2024. We are happy to share relevant entries on
          request to journalists or academics studying local media.
        </p>

        <h2 style={h2Style}>Contact</h2>
        <p>
          All corrections enquiries:{" "}
          <a href="mailto:editorial@gallery.je" style={linkStyle}>editorial@gallery.je</a>
        </p>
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

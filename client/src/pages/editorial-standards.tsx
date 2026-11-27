import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function EditorialStandards() {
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
            How Gallery works
          </div>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(28px, 5vw, 48px)", fontWeight: 400, color: "#fff", margin: 0 }}>
            Editorial standards + ethics
          </h1>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{ maxWidth: 740, padding: "56px 24px 96px", fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.7, color: "#1f1f1f" }}
      >
        <p>
          Gallery Magazine has been published in Jersey, Channel Islands since 2004. This page sets out the editorial
          standards we hold ourselves to across print and online at gallery.je. These standards apply equally to staff
          writers, commissioned freelancers and columnists.
        </p>

        <h2 style={h2Style}>Independence</h2>
        <p>
          Gallery is independently owned and operated by Factory Publishing Ltd. Our editorial direction is set by the
          editor; advertisers, sponsors and commercial partners do not influence what we cover or how. Sponsored
          content, advertorial and partner features are clearly marked as such so readers can tell what is editorial
          and what is paid.
        </p>

        <h2 style={h2Style}>Sourcing + fact-checking</h2>
        <p>
          Features rely primarily on first-person reporting: interviews with named sources, visits to the places and
          businesses covered, and material our writers and photographers gather in Jersey. Quotes are checked back with
          sources where there is any doubt. Prices, opening times and other data points are verified before publication
          but can change — see "Corrections" below.
        </p>
        <p>
          When we rely on third-party reporting, we attribute it in the body of the article, link to the original where
          possible, and name the source. We do not publish anonymous allegations about identifiable individuals.
        </p>

        <h2 style={h2Style}>Named authorship + bylines</h2>
        <p>
          Every editorial piece carries a named byline. You can see a writer's full published work on their{" "}
          <a href="/authors" style={linkStyle}>contributor page</a>. Photography is credited to the photographer where
          available; stock or supplied images are marked.
        </p>

        <h2 style={h2Style}>Right of reply</h2>
        <p>
          Where an article is critical of a named person or organisation, we offer the subject a reasonable opportunity
          to respond before publication. Responses received after publication that raise material concerns are added to
          the article as an update, with the date and the nature of the change recorded.
        </p>

        <h2 style={h2Style}>Conflicts of interest</h2>
        <p>
          Writers declare any financial, personal or professional relationship with the subject of a piece. Material
          conflicts are either noted at the top of the article or the piece is reassigned. Review pieces (restaurants,
          hotels, products) note when a visit or sample was provided free; otherwise assume our team paid.
        </p>

        <h2 style={h2Style}>Images + privacy</h2>
        <p>
          Event + paparazzi photography shows people at public events who are reasonably on notice that they may be
          photographed. If you appear in a Gallery photograph and would like it removed, email{" "}
          <a href="mailto:editorial@gallery.je" style={linkStyle}>editorial@gallery.je</a> and we will consider the
          request promptly.
        </p>

        <h2 style={h2Style}>Corrections</h2>
        <p>
          We correct factual errors as soon as we are made aware of them. See the full{" "}
          <a href="/corrections" style={linkStyle}>corrections policy</a> for how to submit a correction and how we
          record changes.
        </p>

        <h2 style={h2Style}>AI and automation</h2>
        <p>
          Gallery articles are written by named human journalists. We use AI tools for routine production tasks
          (grammar + spellcheck, image processing, generating draft alt-text for accessibility). AI is not used to
          generate article text or imagery that is passed off as human work, and all editorial decisions are made by
          named editors.
        </p>

        <h2 style={h2Style}>Contact the editor</h2>
        <p>
          Questions about these standards or about a specific piece:
          <br />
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
const linkStyle: React.CSSProperties = {
  color: "hsl(182 55% 36%)",
  textDecoration: "underline",
};

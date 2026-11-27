import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function Contact() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div
        className="w-full flex items-center justify-center text-center px-6"
        style={{
          minHeight: "clamp(260px, 36vw, 440px)",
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
            Get in touch
          </div>
          <h1
            style={{
              fontFamily: "Georgia, serif",
              fontSize: "clamp(28px, 5vw, 52px)",
              fontWeight: 400,
              letterSpacing: "-0.5px",
              color: "#fff",
              margin: 0,
            }}
          >
            Contact Gallery
          </h1>
          <p
            className="max-w-xl"
            style={{
              fontFamily: "Georgia, serif",
              fontSize: "clamp(14px, 1.8vw, 18px)",
              color: "rgba(255,255,255,0.85)",
              lineHeight: 1.6,
              margin: "20px auto 0",
            }}
          >
            Editorial, advertising, corrections or just saying hello — we'd love to hear from you.
          </p>
        </div>
      </div>

      <main
        className="mx-auto"
        style={{ maxWidth: 760, padding: "56px 24px 96px", fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.7, color: "#1f1f1f" }}
      >
        <section style={{ marginBottom: 40 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 24, margin: "0 0 12px" }}>Editorial</h2>
          <p style={{ margin: "0 0 10px" }}>
            Story ideas, press releases, corrections and general editorial enquiries:
          </p>
          <p style={{ margin: 0 }}>
            <a href="mailto:editorial@gallery.je" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
              editorial@gallery.je
            </a>
          </p>
        </section>

        <section style={{ marginBottom: 40 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 24, margin: "0 0 12px" }}>Advertising</h2>
          <p style={{ margin: "0 0 10px" }}>
            Display advertising, sponsored features, media-pack requests and rate-card enquiries:
          </p>
          <p style={{ margin: "0 0 10px" }}>
            <a href="mailto:advertising@gallery.je" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
              advertising@gallery.je
            </a>
          </p>
          <p style={{ margin: 0 }}>
            See the{" "}
            <a href="/media-pack" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
              media pack
            </a>{" "}
            for formats and audience details.
          </p>
        </section>

        <section style={{ marginBottom: 40 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 24, margin: "0 0 12px" }}>Privacy &amp; takedowns</h2>
          <p style={{ margin: "0 0 10px" }}>
            Data-protection requests and content-takedown enquiries:
          </p>
          <p style={{ margin: 0 }}>
            <a href="mailto:privacy@gallery.je" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
              privacy@gallery.je
            </a>
          </p>
        </section>

        <section style={{ marginBottom: 40 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 24, margin: "0 0 12px" }}>Address</h2>
          <p style={{ margin: 0 }}>
            Factory Publishing Ltd
            <br />
            St Helier
            <br />
            Jersey JE1
            <br />
            Channel Islands
          </p>
        </section>

        <section>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 24, margin: "0 0 12px" }}>On the web</h2>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>
              <a href="https://www.instagram.com/gallery_mag/" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
                Instagram @gallery_mag
              </a>
            </li>
            <li>
              <a href="https://www.facebook.com/gallerymagjsy" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
                Facebook /gallerymagjsy
              </a>
            </li>
            <li>
              <a href="https://www.linkedin.com/company/gallery-magazine-jersey/" style={{ color: "hsl(182 55% 36%)", textDecoration: "underline" }}>
                LinkedIn /gallery-magazine-jersey
              </a>
            </li>
          </ul>
        </section>
      </main>

      <Footer />
    </div>
  );
}

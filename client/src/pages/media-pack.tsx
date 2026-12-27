import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Download } from "lucide-react";

const editions2027 = [
  { number: 212, months: "Feb / Mar", supplements: "Women in Business, New Life: Early Parenthood & Women's Health, Bridal Bible, Expression: Performing Arts", editorial: "13 January", artwork: "20 January" },
  { number: 213, months: "Apr / May", supplements: "Gradu8, Shift: Tech", editorial: "17 March", artwork: "24 March" },
  { number: 214, months: "Jun / Jul", supplements: "ESG, CSR & Eco, Nautical: Boating, Agenda: Law", editorial: "12 May", artwork: "19 May" },
  { number: 215, months: "Aug / Sep", supplements: "Gradu8, Ask an Expert: Consultancies", editorial: "14 July", artwork: "21 July" },
  { number: 216, months: "Oct / Nov", supplements: "Agenda: Wealth, Family Law", editorial: "15 September", artwork: "22 September" },
  { number: 217, months: "Dec / Jan", supplements: "Gradu8, Gorgeous Gift Guide, Architecture, Home & Interiors, Wellness", editorial: "17 November", artwork: "24 November" },
];

const printStats = [
  { value: "6,000", label: "copies printed per edition" },
  { value: "21,000", label: "readers per edition (average 3.5 readers per copy)" },
  { value: "184", label: "pick-up locations, including 15 Gallery stands" },
  { value: "6", label: "bi-monthly issues a year, each on shelves for two months" },
];

const socialStats = [
  { value: "340K", label: "views, up 83% on the previous 90 days" },
  { value: "37K", label: "accounts reached, up 74%" },
  { value: "145K", label: "views from people who don't yet follow us" },
  { value: "4,721", label: "followers, 72% of them in Jersey" },
];

const readerProfiles = [
  {
    key: "starting-out",
    superhead: "Starting Out",
    title: "Building the first chapter",
    copy: "Building careers, planning weddings, buying first homes. Loyal to local brands and quick to try somewhere new. Gallery has been their reflection since they first picked it up.",
  },
  {
    key: "settled-in",
    superhead: "Settled In",
    title: "The ones booking the table",
    copy: "Grew up with Gallery. Careers and families in full swing, they're the ones booking the table and the holiday. Financially secure, building their forever homes and collecting the pieces that matter.",
  },
  {
    key: "time-to-spare",
    superhead: "Time to Spare",
    title: "Fewer commitments, more to spend",
    copy: "Fewer commitments, more to spend. They read every page in print and act on what they see. Still spotting their grandchildren in Paparazzi, still booking tables at the latest openings, still engaged in the arts.",
  },
];

const readershipPhotos = [
  {
    key: "abc1",
    image: "/media/readership-abc1.jpg",
    superhead: "Forward-thinking",
    title: "ABC1 readership",
  },
  {
    key: "all-ages",
    image: "/media/readership-eighteen-to-eighty.jpg",
    superhead: "Readers from",
    title: "Eighteen to eighty",
  },
  {
    key: "style-substance",
    image: "/media/readership-style-substance.jpg",
    superhead: "People who appreciate",
    title: "Style & substance",
  },
];

const ageBands = [
  { band: "18–24", pct: 10.1 },
  { band: "25–34", pct: 24.0 },
  { band: "35–44", pct: 30.0 },
  { band: "45–54", pct: 21.2 },
  { band: "55–64", pct: 10.8 },
  { band: "65+", pct: 3.5 },
];

const locationStats = [
  { place: "Jersey", pct: 71.8 },
  { place: "United Kingdom", pct: 14.9 },
  { place: "United States", pct: 2.7 },
  { place: "Guernsey", pct: 1.8 },
];

const distributionPillars = [
  { title: "Stand Network", copy: "Exclusive distribution with Marks & Spencer, plus stands in cafés, garden centres and shops across the island." },
  { title: "Business Drops", copy: "Delivered direct to selected businesses across the island, where readers have time to browse." },
  { title: "Hotels & Visitors", copy: "In 4 and 5-star hotel rooms alongside our Visitor Guide, the official visitor publication of Visit Jersey." },
];

const sections = [
  { title: "Events", image: "/media/content-events.jpg", copy: "Corporate, charity and nightlife events across the island — our see-and-be-seen pages shot and written by our own team." },
  { title: "Fashion & Beauty", image: "/media/content-fashion.jpg", copy: "Jersey's best quality fashion shoots, featuring local photographers, models, stylists and the retailers dressing the island." },
  { title: "Interiors & Property", image: "/media/content-interiors.jpg", copy: "Stunning local homes and the designers, architects and makers behind Jersey's most beautiful spaces." },
  { title: "Culture & The Arts", image: "/media/content-culture.jpg", copy: "Arts, music, theatre, film and the cultural heartbeat of the island — Gallery champions local creative talent all year round." },
  { title: "Local Personalities", image: "/media/content-personalities.jpg", copy: "Profiles, interviews and features about the people of Jersey — from entrepreneurs and creatives to the community figures making a difference." },
  { title: "Charity", image: "/media/content-charity.jpg", copy: "The causes, campaigns and volunteers that shape the island — giving Jersey's charitable sector the coverage it deserves." },
  { title: "Technology & Motoring", image: "/media/content-tech-motoring.jpg", copy: "What to drive, what to buy and what's coming next — reviews, test drives and the gadgets shaping Jersey life." },
  { title: "Business / Agenda", image: "/media/content-business.jpg", copy: "Thought leadership, business profiles and sector news for Jersey's professional community — delivered with Gallery's signature editorial voice." },
  { title: "Relative Values", image: "/media/content-relative-values.jpg", copy: "The people behind the brands — family businesses, generational stories and the partnerships that keep Jersey's economy ticking." },
  { title: "Food & Drink", image: "/media/content-food-drink.jpg", copy: "Restaurant openings, chef profiles and recipes — the best places to eat and drink in Jersey, from fine dining to the latest hole-in-the-wall." },
  { title: "Sports", image: "/media/content-sports.jpg", copy: "The clubs, teams and individuals keeping Jersey active — from grassroots to representative sport." },
  { title: "Paparazzi", image: "/media/content-paparazzi.jpg", copy: "Jersey's nightlife, captured. The parties, the people and the moments that make the island after dark." },
];

const distributionPhotos = [
  "/media/distribution-stand-a.jpg",
  "/media/distribution-stand-b.jpg",
  "/media/distribution-cafe.jpg",
  "/media/distribution-hotel.jpg",
];

const rateCard = [
  { ad: "Full Page", size: "210×297mm + 3mm bleed", single: 1450, two: 1305, four: 1160, annualDD: 1015, annualPre: 943 },
  { ad: "Half Page", size: "Portrait 93×277mm / Landscape 190×137mm", single: 795, two: 716, four: 636, annualDD: 557, annualPre: 517 },
  { ad: "Quarter Page", size: "93×137mm", single: 395, two: 356, four: 316, annualDD: 277, annualPre: 257 },
  { ad: "Double Page Spread", size: "420×297mm + 3mm bleed", single: 1995, two: 1796, four: 1596, annualDD: 1397, annualPre: 1297 },
  { ad: "Inside Front Cover", size: "210×297mm + 3mm bleed", single: 1895, two: 1706, four: 1516, annualDD: 1327, annualPre: 1232 },
  { ad: "Inside Front DPS", size: "420×297mm + 3mm bleed", single: 1995, two: 1796, four: 1596, annualDD: 1397, annualPre: 1297 },
  { ad: "Inside Back Cover", size: "210×297mm + 3mm bleed", single: 1595, two: 1436, four: 1276, annualDD: 1117, annualPre: 1037 },
  { ad: "Back Cover", size: "210×297mm + 3mm bleed", single: 2275, two: 2048, four: 1820, annualDD: 1593, annualPre: 1479 },
  { ad: "Page + Page*", size: "Full page ad + 500-word editorial page", single: 1550, two: 1395, four: 1240, annualDD: 1085, annualPre: 1008 },
  { ad: "Quarter + Quarter", size: "Quarter page ad + 200 words", single: 525, two: 473, four: 420, annualDD: 368, annualPre: 341 },
  { ad: "Intro Banner", size: "60×190mm", single: 575, two: 518, four: 460, annualDD: 403, annualPre: 374 },
  { ad: "Solus Banner ROP", size: "60×190mm + 20% creative breakout", single: 475, two: 428, four: 380, annualDD: 333, annualPre: 309 },
  { ad: "Nightlife Banner DPS", size: "30×400mm", single: 340, two: 306, four: 272, annualDD: 238, annualPre: 221 },
  { ad: "Event Coverage Page*", size: "Photographer, print and digital coverage", single: 595, two: null, four: null, annualDD: null, annualPre: null },
  { ad: "Event Coverage Half*", size: "6 submitted images + 100-word description", single: 275, two: null, four: null, annualDD: null, annualPre: null },
];

const fmt = (v: number | null) => v === null ? "—" : `£${v.toLocaleString()}`;

export default function MediaPack() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero */}
      <section
        className="text-white py-16 border-b border-border"
        style={{
          backgroundImage: "linear-gradient(rgba(80,30,120,0.55), rgba(80,30,120,0.55)), url('/media/gallery-collage.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center top",
          backgroundRepeat: "no-repeat",
        }}
      >
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="max-w-[720px]">
            <div
              className="mb-4"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Media Pack & Rate Card 2027
            </div>
            <h1
              className="mb-6"
              style={{ fontFamily: "Georgia, serif", fontSize: "clamp(32px, 5vw, 52px)", fontWeight: 400, lineHeight: 1.1, letterSpacing: "-0.5px" }}
            >
              22 years of reflecting Jersey.
            </h1>
            <p style={{ fontFamily: "Georgia, serif", fontSize: 19, lineHeight: 1.6, color: "rgba(255,255,255,0.88)", fontStyle: "italic" }}>
              Want to talk to forward-thinking islanders? Do it with Gallery. 22 years of fashion, events, culture, property, food and business, written so that readers choose to pick it up.
            </p>
          </div>
          <div className="mt-10 flex flex-col sm:flex-row gap-4">
            <a
              href="/media-pack-2027.pdf"
              download
              className="inline-flex items-center gap-2 px-6 py-3 bg-white text-foreground hover:bg-secondary hover:text-foreground transition-colors"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}
              data-testid="button-download-media-pack"
            >
              <Download className="h-4 w-4" />
              Download Media Pack 2027
            </a>
            <a
              href="mailto:hi@factory.je"
              className="inline-flex items-center justify-center px-6 py-3 border border-white/50 text-white hover:bg-white hover:text-foreground transition-colors"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}
            >
              hi@factory.je
            </a>
          </div>
        </div>
      </section>

      {/* At a glance — print stats */}
      <section className="py-16 bg-white border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              At a Glance · Print
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
              Six issues. Every home, café and hotel room worth being in.
            </h2>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 border-t border-l border-border">
            {printStats.map(s => (
              <div key={s.label} className="border-b border-r border-border p-6 bg-white">
                <div style={{ fontFamily: "Georgia, serif", fontSize: 44, fontWeight: 400, color: "hsl(340 55% 25%)", lineHeight: 1 }}>{s.value}</div>
                <div className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 35%)", lineHeight: 1.5 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Social */}
          <div className="mt-12 mb-6">
            <div
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Social @gallerymagazine · Last 90 Days
            </div>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-0 border-t border-l border-border">
            {socialStats.map(s => (
              <div key={s.label} className="border-b border-r border-border p-6 bg-white">
                <div style={{ fontFamily: "Georgia, serif", fontSize: 40, fontWeight: 400, color: "hsl(340 55% 25%)", lineHeight: 1 }}>{s.value}</div>
                <div className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 35%)", lineHeight: 1.5 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* CPM highlight */}
          <div className="mt-10 bg-foreground text-white p-8 flex flex-col md:flex-row items-start md:items-center gap-6">
            <div style={{ fontFamily: "Georgia, serif", fontSize: 72, fontWeight: 400, lineHeight: 1, color: "white" }}>
              4.5p
            </div>
            <p style={{ fontFamily: "Georgia, serif", fontSize: 18, lineHeight: 1.6, color: "rgba(255,255,255,0.9)" }}>
              per reader for a full page on an annual prepaid booking (£943 ÷ 21,000 readers). A single full page works out at 6.9p per reader.
            </p>
          </div>

          {/* Recent covers */}
          <div className="mt-10">
            <img
              src="/media/covers-2026-strip.jpg"
              alt="Gallery magazine covers, issues 206 to 211"
              className="w-full h-auto"
              loading="lazy"
              data-testid="img-covers-2026"
            />
            <p className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 45%)" }}>
              Gallery in 2026: issues #206 to #211.
            </p>
          </div>
        </div>
      </section>

      {/* 2027 Editions */}
      <section className="py-16 bg-background border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              2027 Editions
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
              Six issues, packed with supplements.
            </h2>
            <p className="mt-3 max-w-[760px]" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 43%)", lineHeight: 1.6 }}>
              Themed supplements reach a focused audience, and each one can be sponsored. Gallery is out on the 1st of the month. Editorial is due a week before artwork.
            </p>
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr style={{ borderBottom: "2px solid hsl(0 0% 4%)" }}>
                  {["#", "Issue", "Supplements", "Editorial", "Artwork"].map(h => (
                    <th
                      key={h}
                      className="pb-3 text-left"
                      style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(0 0% 4%)", paddingRight: 24 }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {editions2027.map((ed) => (
                  <tr key={ed.number} style={{ borderBottom: "1px solid hsl(0 0% 90%)" }}>
                    <td className="py-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(0 0% 4%)", paddingRight: 24 }}>
                      {ed.number}
                    </td>
                    <td className="py-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 20%)", paddingRight: 24, whiteSpace: "nowrap" }}>
                      {ed.months}
                    </td>
                    <td className="py-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 30%)", paddingRight: 24, lineHeight: 1.5 }}>
                      {ed.supplements}
                    </td>
                    <td className="py-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 30%)", paddingRight: 24, whiteSpace: "nowrap" }}>
                      {ed.editorial}
                    </td>
                    <td className="py-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, fontWeight: 600, color: "hsl(0 0% 4%)", whiteSpace: "nowrap" }}>
                      {ed.artwork}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-4">
            {editions2027.map(ed => (
              <div key={ed.number} className="border border-border p-5 bg-white">
                <div className="flex justify-between items-baseline mb-3">
                  <div>
                    <span style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(0 0% 4%)" }}>#{ed.number}</span>
                    <span style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", marginLeft: 8 }}>{ed.months}</span>
                  </div>
                </div>
                <div style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 40%)", marginBottom: 10, lineHeight: 1.5 }}>{ed.supplements}</div>
                <div className="flex gap-6">
                  <div>
                    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(0 0% 60%)", marginBottom: 2 }}>Editorial</div>
                    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 20%)" }}>{ed.editorial}</div>
                  </div>
                  <div>
                    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(0 0% 60%)", marginBottom: 2 }}>Artwork</div>
                    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 12, fontWeight: 600, color: "hsl(0 0% 4%)" }}>{ed.artwork}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Supplement note + free extras */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 bg-white border border-border p-6">
              <p style={{ fontFamily: "Georgia, serif", fontSize: 18, fontStyle: "italic", color: "hsl(0 0% 15%)", lineHeight: 1.5 }}>
                Planning a campaign around a supplement?
              </p>
              <p className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", lineHeight: 1.6 }}>
                Book early. Supplement sponsors get title billing, inside front cover and advertorial to really make your brand shine. Contact us on 01534 811100 or <a href="mailto:hi@factory.je" className="underline">hi@factory.je</a>.
              </p>
            </div>
            <div className="bg-white border border-border p-6">
              <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>Free with a booked campaign</div>
              <h3 className="mt-2 mb-2" style={{ fontFamily: "Georgia, serif", fontSize: 20, color: "hsl(0 0% 4%)" }}>Events pages</h3>
              <p style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", lineHeight: 1.6 }}>
                We cover your launches, talks and parties in our see-and-be-seen events pages.
              </p>
            </div>
            <div className="bg-white border border-border p-6">
              <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>Free with a booked campaign</div>
              <h3 className="mt-2 mb-2" style={{ fontFamily: "Georgia, serif", fontSize: 20, color: "hsl(0 0% 4%)" }}>Business News + Movers & Shakers</h3>
              <p style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", lineHeight: 1.6 }}>
                Share promotions, new hires and company news with Gallery readers.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Readership */}
      <section className="py-16 bg-foreground text-white border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Who is Gallery's reader?
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(28px, 4.5vw, 44px)", fontWeight: 400 }}>
              You are.
            </h2>
            <p className="mt-4 max-w-[640px]" style={{ fontFamily: "Georgia, serif", fontSize: 18, fontStyle: "italic", color: "rgba(255,255,255,0.75)", lineHeight: 1.5 }}>
              Educate, amuse, entertain. If you're 18 or 80 with a sense of humour and an interest in Jersey life, Gallery is for you.
            </p>
          </div>

          {/* Reader profile cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-white/10 mb-10">
            {readerProfiles.map(p => (
              <div key={p.key} className="border-b md:border-b-0 md:border-r border-white/10 last:border-0 flex flex-col">
                <div className="px-8 pt-8 pb-4">
                  <p
                    style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
                  >
                    {p.superhead}
                  </p>
                </div>
                <div className="px-8 pb-8 flex flex-col flex-1">
                  <h3
                    className="mb-3"
                    style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 400, color: "white", fontStyle: "italic" }}
                  >
                    {p.title}
                  </h3>
                  <p style={{ fontFamily: "Georgia, serif", fontSize: 15, lineHeight: 1.75, color: "hsl(0 0% 75%)" }}>
                    {p.copy}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Readership photos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {readershipPhotos.map(p => (
              <figure key={p.key} className="flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-white/5">
                  <img
                    src={p.image}
                    alt={`${p.superhead} ${p.title}`}
                    className="w-full h-full object-cover"
                    data-testid={`img-readership-${p.key}`}
                  />
                </div>
                <figcaption className="pt-4">
                  <p
                    style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
                  >
                    {p.superhead}
                  </p>
                  <p
                    className="mt-1"
                    style={{ fontFamily: "Arial, sans-serif", fontSize: 14, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "white" }}
                  >
                    {p.title}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>

          {/* Instagram audience */}
          <div className="bg-white/[0.06] border border-white/10 p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3 mb-6">
              <h3 style={{ fontFamily: "Georgia, serif", fontSize: 24, fontStyle: "italic", color: "white" }}>Our Instagram audience</h3>
              <span style={{ fontFamily: "Arial, sans-serif", fontSize: 11, color: "rgba(255,255,255,0.55)", letterSpacing: "0.04em" }}>
                @gallerymagazine · Instagram Insights, Dec 2026
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              {/* Age */}
              <div>
                <div className="mb-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>Age</div>
                <div className="space-y-3">
                  {ageBands.map(b => (
                    <div key={b.band} className="flex items-center gap-3">
                      <div style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "rgba(255,255,255,0.75)", width: 52 }}>{b.band}</div>
                      <div className="flex-1 h-2 bg-white/10 relative">
                        <div className="absolute inset-y-0 left-0 bg-secondary" style={{ width: `${(b.pct / 30) * 100}%`, background: "hsl(182 55% 56%)" }} />
                      </div>
                      <div style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "white", width: 48, textAlign: "right" }}>{b.pct.toFixed(1)}%</div>
                    </div>
                  ))}
                </div>
              </div>
              {/* Gender + Where */}
              <div>
                <div className="mb-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>Gender</div>
                <div className="flex h-10 border border-white/15 mb-8">
                  <div className="flex items-center px-4" style={{ width: "66%", background: "hsl(340 55% 25%)", color: "white", fontFamily: "Arial, sans-serif", fontSize: 12 }}>Women 66%</div>
                  <div className="flex items-center px-4 flex-1" style={{ background: "hsl(0 0% 20%)", color: "white", fontFamily: "Arial, sans-serif", fontSize: 12 }}>Men 34%</div>
                </div>
                <div className="mb-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>Where they are</div>
                <div className="space-y-2">
                  {locationStats.map(l => (
                    <div key={l.place} className="flex justify-between border-b border-white/10 pb-2" style={{ fontFamily: "Arial, sans-serif", fontSize: 13 }}>
                      <span style={{ color: "rgba(255,255,255,0.85)" }}>{l.place}</span>
                      <span style={{ color: "white", fontWeight: 600 }}>{l.pct.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-8" style={{ fontFamily: "Georgia, serif", fontSize: 15, fontStyle: "italic", color: "rgba(255,255,255,0.75)", lineHeight: 1.6 }}>
              Three in four of our Instagram audience are aged 25–54, and nearly three quarters are in Jersey. The printed magazine reaches further into the 55+ age groups.
            </p>
          </div>
        </div>
      </section>

      {/* Distribution */}
      <section className="py-16 bg-white border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Distribution · Premium production, wide distribution
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
              Our quality reflects your quality.
            </h2>
            <p className="mt-4 max-w-[860px]" style={{ fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.7, color: "hsl(0 0% 20%)", fontStyle: "italic" }}>
              People often ask how a magazine this good can be free. The answer is our advertisers, and we look after them by making sure Gallery is somewhere their brand belongs. We don't door-drop — we put Gallery where people choose to pick it up. Right-sized distribution for Jersey.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border-t border-l border-border mb-10">
            {[
              { value: "184", label: "pick-up locations island-wide" },
              { value: "15", label: "branded Gallery stands for high-volume areas" },
              { value: "Weekly", label: "venue restocks by our own Distro van" },
            ].map(s => (
              <div key={s.label} className="border-b border-r border-border p-6">
                <div style={{ fontFamily: "Georgia, serif", fontSize: 44, fontWeight: 400, color: "hsl(340 55% 25%)", lineHeight: 1 }}>{s.value}</div>
                <div className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 35%)", lineHeight: 1.5 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Distribution in situ */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-10">
            {distributionPhotos.map((src, i) => (
              <div key={src} className="aspect-[4/5] overflow-hidden bg-background">
                <img
                  src={src}
                  alt={`Gallery magazine on display — photo ${i + 1} of 4`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  data-testid={`img-distribution-${i}`}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {distributionPillars.map(p => (
              <div key={p.title}>
                <div style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(0 0% 4%)", borderTop: "1px solid hsl(0 0% 80%)", paddingTop: 14 }}>
                  {p.title}
                </div>
                <p className="mt-3" style={{ fontFamily: "Georgia, serif", fontSize: 15, color: "hsl(0 0% 30%)", lineHeight: 1.7 }}>
                  {p.copy}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-10 bg-background border border-border px-6 py-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 30%)" }}>
            See the full list of outlets at <a href="/distribution" className="underline">www.gallery.je/distribution</a>.
          </p>
        </div>
      </section>

      {/* Content sections */}
      <section className="py-16 bg-background border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Content
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
              Something for everyone.
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 border-t border-l border-border">
            {sections.map(s => (
              <div key={s.title} className="border-b border-r border-border bg-white flex flex-col">
                <div className="aspect-[4/3] overflow-hidden bg-background">
                  <img
                    src={s.image}
                    alt={`${s.title} — Gallery magazine spread`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    data-testid={`img-content-${s.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <h3
                    className="mb-3"
                    style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(0 0% 4%)" }}
                  >
                    {s.title}
                  </h3>
                  <p style={{ fontFamily: "Georgia, serif", fontSize: 14, lineHeight: 1.7, color: "hsl(0 0% 40%)" }}>
                    {s.copy}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Digital & Events */}
      <section className="py-16 bg-white border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Digital & Events
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
              Your event, seen by thousands.
            </h2>
            <p className="mt-4 max-w-[760px]" style={{ fontFamily: "Georgia, serif", fontSize: 17, fontStyle: "italic", color: "hsl(0 0% 25%)", lineHeight: 1.6 }}>
              We love covering events at Gallery, and our audience love seeing them. Get your launch seen by everyone who wasn't on the guest list. The busier, the better.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Event coverage package */}
            <div className="border border-border p-8 bg-background">
              <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>
                New for 2027
              </div>
              <h3 className="mt-2 mb-5" style={{ fontFamily: "Georgia, serif", fontSize: 28, color: "hsl(0 0% 4%)" }}>
                Event Coverage Package
              </h3>
              <ul className="space-y-3 mb-6" style={{ fontFamily: "Georgia, serif", fontSize: 16, color: "hsl(0 0% 20%)" }}>
                <li>A Gallery photographer at your event</li>
                <li>Photo carousel on @gallerymagazine, posted as a collaboration with your account</li>
                <li>Instagram stories on the night</li>
                <li>Coverage printed in the next edition</li>
                <li>Edited photos for your own channels</li>
              </ul>
              <div className="flex justify-between items-baseline border-t border-border pt-4">
                <span style={{ fontFamily: "Arial, sans-serif", fontSize: 11, color: "hsl(0 0% 50%)", letterSpacing: "0.04em" }}>Package price, ex GST</span>
                <span style={{ fontFamily: "Georgia, serif", fontSize: 32, fontWeight: 400, color: "hsl(340 55% 25%)" }}>£595</span>
              </div>
            </div>

            {/* Events on us + newsletter */}
            <div className="flex flex-col gap-6">
              <div className="border border-border p-8 bg-foreground text-white flex-1">
                <h3 className="mb-3" style={{ fontFamily: "Georgia, serif", fontSize: 24, fontStyle: "italic" }}>Events, on us.</h3>
                <p style={{ fontFamily: "Georgia, serif", fontSize: 15, lineHeight: 1.7, color: "rgba(255,255,255,0.85)" }}>
                  Book a year with Gallery and we'll cover your events free of charge, with collaborative posts shared on @gallerymagazine. Shot and written by our team and shared with our followers, it's our thank you for sticking with us.
                </p>
              </div>
              <div className="border border-border p-8 bg-background">
                <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>
                  Coming in 2027
                </div>
                <h3 className="mt-2 mb-2" style={{ fontFamily: "Georgia, serif", fontSize: 22, color: "hsl(0 0% 4%)" }}>The Gallery newsletter</h3>
                <p style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", lineHeight: 1.6 }}>
                  Launching with sponsor slots — get in early to be part of it.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 bg-[hsl(340_30%_96%)] border border-[hsl(340_30%_85%)] px-6 py-5" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(340 30% 25%)", lineHeight: 1.6 }}>
            <strong>Event organisers:</strong> tell us what's coming up and we'll send someone to capture your crowd. Email <a href="mailto:paparazzi@gallery.je" className="underline">paparazzi@gallery.je</a>. Event coverage is free for clients with a booked campaign.
          </div>
        </div>
      </section>

      {/* Rate Card */}
      <section className="py-16 bg-background border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-8 items-end">
            <div>
              <div
                className="mb-3"
                style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
              >
                Rate Card 2027
              </div>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
                Book more, pay less.
              </h2>
              <p className="mt-3 max-w-[720px]" style={{ fontFamily: "Georgia, serif", fontSize: 16, fontStyle: "italic", color: "hsl(0 0% 25%)", lineHeight: 1.6 }}>
                In the last ten years, Jersey prices have gone up 52%. Our full page has gone up 7%. The more issues you book, the less each one costs — so book all six for our best rates, by Direct Debit or prepaid.
              </p>
            </div>
            <div className="bg-foreground text-white p-6 min-w-[260px]">
              <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}>
                Book 6 full pages, prepaid
              </div>
              <div className="mt-3" style={{ fontFamily: "Georgia, serif", fontSize: 40, fontWeight: 400, color: "white", lineHeight: 1.1 }}>
                Save £3,042
              </div>
              <div className="mt-2" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "rgba(255,255,255,0.65)" }}>
                vs six single bookings
              </div>
            </div>
          </div>

          {/* Desktop rate card table */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full border-collapse" data-testid="table-rate-card">
              <thead>
                <tr style={{ borderBottom: "2px solid hsl(0 0% 4%)" }}>
                  <th className="pb-3 text-left" style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(0 0% 4%)", paddingRight: 20, minWidth: 180 }}>
                    Advert
                  </th>
                  <th className="pb-3 text-left" style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(0 0% 4%)", paddingRight: 20, minWidth: 220 }}>
                    Size
                  </th>
                  <th className="pb-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(0 0% 4%)", paddingRight: 16 }}>
                    Single
                  </th>
                  <th className="pb-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(0 0% 40%)", paddingRight: 16 }}>
                    2 Issues<br />
                    <span style={{ fontWeight: 400, fontSize: 9 }}>10% off</span>
                  </th>
                  <th className="pb-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(0 0% 40%)", paddingRight: 24 }}>
                    4 Issues<br />
                    <span style={{ fontWeight: 400, fontSize: 9 }}>20% off</span>
                  </th>
                  <th className="pb-3 text-right" colSpan={2} style={{ fontFamily: "Arial, sans-serif", fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "hsl(340 55% 25%)", background: "hsl(340 30% 96%)", paddingLeft: 12, paddingRight: 12 }}>
                    6 Issues (Annual)
                  </th>
                </tr>
                <tr style={{ borderBottom: "1px solid hsl(0 0% 85%)", background: "hsl(340 30% 96%)" }}>
                  <th colSpan={5} />
                  <th className="pb-2 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 9, fontWeight: 400, color: "hsl(340 50% 30%)", paddingRight: 12, paddingLeft: 12 }}>
                    Direct Debit
                  </th>
                  <th className="pb-2 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 9, fontWeight: 400, color: "hsl(340 50% 30%)", paddingLeft: 12, paddingRight: 12 }}>
                    Prepaid
                  </th>
                </tr>
              </thead>
              <tbody>
                {rateCard.map((row, i) => (
                  <tr key={row.ad} style={{ borderBottom: "1px solid hsl(0 0% 90%)", background: i % 2 === 0 ? "white" : "hsl(0 0% 98%)" }}>
                    <td className="py-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 600, color: "hsl(0 0% 4%)", paddingRight: 20 }}>
                      {row.ad}
                    </td>
                    <td className="py-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 11, color: "hsl(0 0% 50%)", paddingRight: 20 }}>
                      {row.size}
                    </td>
                    <td className="py-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(0 0% 4%)", paddingRight: 16 }}>
                      {fmt(row.single)}
                    </td>
                    <td className="py-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 30%)", paddingRight: 16 }}>
                      {fmt(row.two)}
                    </td>
                    <td className="py-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 30%)", paddingRight: 24 }}>
                      {fmt(row.four)}
                    </td>
                    <td className="py-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(340 55% 25%)", paddingRight: 12, paddingLeft: 12, background: "hsl(340 30% 96%)" }}>
                      {fmt(row.annualDD)}
                    </td>
                    <td className="py-3 text-right" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(340 55% 25%)", paddingLeft: 12, paddingRight: 12, background: "hsl(340 30% 96%)" }}>
                      {fmt(row.annualPre)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile rate cards */}
          <div className="lg:hidden space-y-3">
            {rateCard.map(row => (
              <div key={row.ad} className="bg-white border border-border p-5">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(0 0% 4%)" }}>{row.ad}</div>
                    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 11, color: "hsl(0 0% 50%)", marginTop: 2 }}>{row.size}</div>
                  </div>
                  <div style={{ fontFamily: "Arial, sans-serif", fontSize: 18, fontWeight: 700, color: "hsl(0 0% 4%)" }}>{fmt(row.single)}</div>
                </div>
                {row.two !== null && (
                  <div className="flex gap-4 mt-3 pt-3 border-t border-border flex-wrap">
                    <div>
                      <div style={{ fontFamily: "Arial, sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(0 0% 60%)" }}>2 issues (−10%)</div>
                      <div style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 30%)" }}>{fmt(row.two)}</div>
                    </div>
                    <div>
                      <div style={{ fontFamily: "Arial, sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(0 0% 60%)" }}>4 issues (−20%)</div>
                      <div style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 30%)" }}>{fmt(row.four)}</div>
                    </div>
                    {row.annualDD !== null && (
                      <div>
                        <div style={{ fontFamily: "Arial, sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(340 55% 35%)" }}>Annual DD</div>
                        <div style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(340 55% 25%)" }}>{fmt(row.annualDD)}</div>
                      </div>
                    )}
                    {row.annualPre !== null && (
                      <div>
                        <div style={{ fontFamily: "Arial, sans-serif", fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(340 55% 35%)" }}>Annual Prepaid</div>
                        <div style={{ fontFamily: "Arial, sans-serif", fontSize: 13, fontWeight: 700, color: "hsl(340 55% 25%)" }}>{fmt(row.annualPre)}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-border p-6">
              <h4 style={{ fontFamily: "Georgia, serif", fontSize: 20, color: "hsl(0 0% 4%)" }}>Advertorial</h4>
              <p className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", lineHeight: 1.6 }}>
                Client-supplied, approved editorial at a 10% premium on the equivalent ad rate. From quarter page.
              </p>
            </div>
            <div className="bg-foreground text-white p-6">
              <h4 style={{ fontFamily: "Georgia, serif", fontSize: 20 }}>Artwork creation**</h4>
              <p className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 1.6 }}>
                No designer? Send your content by the editorial deadline and we'll design your advert.
              </p>
            </div>
            <div className="bg-white border border-border p-6">
              <h4 style={{ fontFamily: "Georgia, serif", fontSize: 20, color: "hsl(0 0% 4%)" }}>Discounts</h4>
              <p className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "hsl(0 0% 40%)", lineHeight: 1.6 }}>
                Media agency 10% · Charity 40% · Strategic Partner 50%
              </p>
            </div>
          </div>

          <p className="mt-6" style={{ fontFamily: "Arial, sans-serif", fontSize: 11, color: "hsl(0 0% 55%)", lineHeight: 1.6 }}>
            All prices in GBP and subject to 5% GST. *Event attendance and coverage free for clients with booked campaigns. **Artwork creation available on specific features only.
          </p>
        </div>
      </section>

      {/* Buy the Cover */}
      <section className="py-16 bg-white border-b border-border">
        <div className="max-w-[1296px] mx-auto px-6">
          <div className="mb-10">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              Buy the Cover
            </div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(26px, 4.5vw, 40px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}>
              Everyone judges a magazine by its cover.
            </h2>
            <p className="mt-3" style={{ fontFamily: "Georgia, serif", fontSize: 18, color: "hsl(0 0% 25%)", lineHeight: 1.5 }}>
              So make it yours. Six covers a year, one brand per issue, two months on the stands.
            </p>
            <p className="mt-4 max-w-[860px]" style={{ fontFamily: "Georgia, serif", fontSize: 16, fontStyle: "italic", color: "hsl(0 0% 30%)", lineHeight: 1.7 }}>
              We don't stick adverts on our front page, and we never will. What we do is make a Gallery cover with you. Imagine your product, your shoot or your pattern, designed by our team so it sits on the stand looking like it belongs there. We give it a story inside, so anyone who picks it up has somewhere to go.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-start">
            <div className="grid grid-cols-2 gap-0 border-t border-l border-border">
              {[
                { title: "The front cover", copy: "Designed with you by the Gallery team. Pattern, product or a full shoot." },
                { title: "Your story inside", copy: "A five-page feature that tells the story behind the cover." },
                { title: "The cover reveal", copy: "Shared in print and digital on publication." },
                { title: "Two months on display", copy: "On every stand, desk and coffee table we reach, cover side up." },
              ].map(item => (
                <div key={item.title} className="border-b border-r border-border p-5">
                  <h3 style={{ fontFamily: "Georgia, serif", fontSize: 18, color: "hsl(0 0% 4%)", marginBottom: 6 }}>{item.title}</h3>
                  <p style={{ fontFamily: "Georgia, serif", fontSize: 14, color: "hsl(0 0% 35%)", lineHeight: 1.6 }}>{item.copy}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-3 gap-4">
                {[
                  { num: "1", title: "The masthead stays", copy: "GALLERY sits at the top, every time. That's why it works." },
                  { num: "2", title: "We design it together", copy: "No supplied ads. You bring the brand, we make it a Gallery cover." },
                  { num: "3", title: "First come, first served", copy: "Six covers a year — book early." },
                ].map(r => (
                  <div key={r.num} className="bg-background border border-border p-4">
                    <div style={{ fontFamily: "Georgia, serif", fontSize: 24, color: "hsl(340 55% 25%)", lineHeight: 1 }}>{r.num}</div>
                    <h4 className="mt-2" style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "hsl(0 0% 4%)" }}>{r.title}</h4>
                    <p className="mt-2" style={{ fontFamily: "Georgia, serif", fontSize: 12, color: "hsl(0 0% 35%)", lineHeight: 1.6 }}>{r.copy}</p>
                  </div>
                ))}
              </div>
              <div className="bg-foreground text-white p-8">
                <div className="flex justify-between items-baseline flex-wrap gap-3">
                  <h3 style={{ fontFamily: "Georgia, serif", fontSize: 28, color: "white" }}>Cover package</h3>
                  <span style={{ fontFamily: "Georgia, serif", fontSize: 44, fontWeight: 400, color: "hsl(182 55% 65%)", lineHeight: 1 }}>£5,000</span>
                </div>
                <p className="mt-3" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "rgba(255,255,255,0.75)", lineHeight: 1.6 }}>
                  Per issue, including cover design and five-page inside feature.
                </p>
                <p className="mt-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 13, color: "rgba(255,255,255,0.85)" }}>
                  01534 811100 · <a href="mailto:hi@factory.je" className="underline text-white">hi@factory.je</a>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 bg-background border-b border-border">
        <div className="max-w-[1080px] mx-auto px-6">
          <div className="mb-10 text-center">
            <div
              className="mb-3"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
            >
              What Our Clients Say
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {[
              { quote: "It's a really positive experience working with the Gallery team. They are easy to deal with, always responsive and helpfully accommodating when it comes to last-minute changes. We have a good working relationship and appreciate their insights on how best to get our message out to their audience. The results have been positive.", attr: "Christie Robinson, Jersey Water" },
              { quote: "When looking to advertise we use Gallery for a number of reasons. First and foremost it is Jersey's leading publication. The magazine attracts a diverse readership which runs hand in hand with the many different services The Club Hotel, Bohemia Restaurant and The Club Spa offer.", attr: "Tim Phillips, The Club Hotel & Spa / Bohemia" },
              { quote: "As part of our annual advertising package we've had several fantastic looking property profiles from which we've had a great response. This is a glossy magazine that really works for us… Savills have a very high standard of imagery use — and Gallery showcases those pictures perfectly. Being able to offer our clients a property profile is a massive selling point for us when we're undertaking an instruction.", attr: "Geri O'Brien, Savills" },
              { quote: "We just love the Gallery guys — a first class group of young professionals that deliver every time. They're a stylish group producing a stylish mag (that a stylish shop would want to be part of) — if profile is important it's best to stick with Gallery.", attr: "Lesley Baudin, Manna" },
            ].map(t => (
              <blockquote key={t.attr} className="border-l-2 border-[hsl(182_55%_56%)] pl-6">
                <p style={{ fontFamily: "Georgia, serif", fontSize: 16, fontStyle: "italic", color: "hsl(0 0% 20%)", lineHeight: 1.7 }}>
                  "{t.quote}"
                </p>
                <footer className="mt-4" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", color: "hsl(0 0% 4%)", textTransform: "uppercase" }}>
                  — {t.attr}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-background">
        <div className="max-w-[720px] mx-auto px-6 text-center">
          <div
            className="mb-4"
            style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "hsl(182 55% 56%)" }}
          >
            Advertise with us
          </div>
          <h2
            className="mb-6"
            style={{ fontFamily: "Georgia, serif", fontSize: "clamp(24px, 4vw, 36px)", fontWeight: 400, color: "hsl(0 0% 4%)" }}
          >
            Ready to reach Jersey's most engaged readers?
          </h2>
          <p
            className="mb-8"
            style={{ fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.75, color: "hsl(0 0% 40%)", fontStyle: "italic" }}
          >
            Download the full media pack for ad specifications and detailed readership data, or get in touch to discuss a campaign.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href="/media-pack-2027.pdf"
              download
              className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-foreground text-white hover:bg-secondary hover:text-foreground transition-colors"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}
              data-testid="button-download-media-pack-cta"
            >
              <Download className="h-4 w-4" />
              Download Media Pack 2027
            </a>
            <a
              href="mailto:hi@factory.je"
              className="inline-flex items-center justify-center px-8 py-4 border border-foreground text-foreground hover:bg-foreground hover:text-white transition-colors"
              style={{ fontFamily: "Arial, sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" }}
              data-testid="link-contact-advertising"
            >
              Get in Touch
            </a>
          </div>
          <p className="mt-6" style={{ fontFamily: "Arial, sans-serif", fontSize: 12, color: "hsl(0 0% 50%)" }}>
            20 Minden Street, St Helier, Jersey JE2 4SU · 01534 811100 · <a href="mailto:hi@factory.je" className="underline">hi@factory.je</a>
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}

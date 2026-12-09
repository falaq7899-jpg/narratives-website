// Builds the Narratives website from the files in /content into /dist.
// Vercel runs this automatically every time a change is published.
// Run locally with: node build.js
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const STATIC = path.join(ROOT, "static");
const SITE_URL = "https://narratives.ae";

// ---------- helpers ----------
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, "content", p), "utf8"));
const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const lines = (s = "") => esc(s).replace(/\n\n/g, "<br><br>").replace(/\n/g, "<br>");
const pad = (n) => String(n).padStart(2, "0");

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    e.isDirectory() ? copyDir(s, d) : fs.copyFileSync(s, d);
  }
}

// Reads a JPEG/PNG/WebP width without extra libraries (for responsive images).
function imageWidth(file) {
  try {
    const b = fs.readFileSync(file);
    if (b[0] === 0x89 && b[1] === 0x50) return b.readUInt32BE(16); // PNG
    if (b.toString("ascii", 0, 4) === "RIFF") { // WebP
      const t = b.toString("ascii", 12, 16);
      if (t === "VP8X") return 1 + b.readUIntLE(24, 3);
      if (t === "VP8 ") return b.readUInt16LE(26) & 0x3fff;
      if (t === "VP8L") return 1 + (((b[22] & 0x3f) << 8) | b[21]);
    }
    let i = 2; // JPEG
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return b.readUInt16BE(i + 7);
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch (e) {}
  return 1600;
}

// <img> with a phone-size version when "name-sm.jpg" exists next to the image.
function img(src, alt, { cls = "", sizes = "(max-width: 900px) 100vw, 50vw", lazy = true, priority = false } = {}) {
  if (!src) return "";
  const local = path.join(STATIC, src);
  const ext = path.extname(src);
  const sm = src.slice(0, -ext.length) + "-sm" + ext;
  let srcset = "";
  if (fs.existsSync(path.join(STATIC, sm))) {
    srcset = ` srcset="${sm} 800w, ${src} ${imageWidth(local)}w" sizes="${sizes}"`;
  }
  return `<img${cls ? ` class="${cls}"` : ""} src="${src}"${srcset}${lazy ? ' loading="lazy"' : ""}${priority ? ' fetchpriority="high"' : ""} decoding="async" alt="${esc(alt)}">`;
}

// ---------- content ----------
const site = read("site.json");
const services = read("services.json");
const testimonials = read("testimonials.json").testimonials || [];
const projects = fs
  .readdirSync(path.join(ROOT, "content", "projects"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ slug: f.replace(/\.json$/, ""), ...read(path.join("projects", f)) }))
  .sort((a, b) => (a.order || 99) - (b.order || 99));

const WA_LINK = `https://wa.me/${site.whatsapp_number}?text=${encodeURIComponent(site.whatsapp_message || "")}`;
const WA_ICON =
  '<svg class="wa" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3.6 20.4l1.3-4.3a8.4 8.4 0 1 1 3.1 3.1z"/><path d="M9.1 7.9c-.4 0-.9.5-.9 1.3 0 2.9 3.6 6.6 6.6 6.6.8 0 1.3-.5 1.3-.9v-.9l-1.9-.9-.9.9c-1.2-.4-2.3-1.5-2.7-2.7l.9-.9-.9-1.9z" fill="currentColor" stroke="none"/></svg>';
const FONTS =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter+Tight:ital,wght@0,300;0,400;0,500;0,700;1,400&family=Pinyon+Script&family=Stack+Sans+Notch:wght@200..700&display=swap" rel="stylesheet">';

// ---------- layout ----------
function head({ title, desc, urlPath, image, extra = "" }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE_URL}${urlPath}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Narratives">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE_URL}${urlPath}">
<meta property="og:image" content="${SITE_URL}${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#e7e4d9">
${extra}
<link rel="icon" href="/images/logo-n.webp">
${FONTS}
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<button class="nav-toggle" aria-label="Menu" onclick="document.querySelector('.nav').classList.toggle('open')"><span></span></button>
<nav class="nav" aria-label="Site">
  <a href="/#what-we-are">Who We Are</a>
  <a href="/#our-work">Our Work</a>
  <a href="/#what-we-do">What We Do</a>
  <a href="/#client-feedback">Testimonials</a>
</nav>
`;
}

function footer() {
  const socials = [
    ["Facebook", site.facebook],
    ["Linkedin", site.linkedin],
    ["Instagram", site.instagram],
  ].filter(([, u]) => u);
  return `<footer class="contact" id="talk">
  <div class="contact-img">
    ${img(site.contact_image, "Narratives interior", { sizes: "(max-width: 900px) 100vw, 534px" })}
    <img class="contact-n" src="/images/logo-n.webp" alt="Narratives monogram">
  </div>
  <div class="contact-body">
    <h2>Let's Start a Conversation</h2>
    <form class="contact-form" onsubmit="return sendEnquiry(event)">
      <div class="field"><label for="email">Email*</label><input id="email" name="email" type="email" required></div>
      <label class="check"><input type="checkbox" name="session" required> Let's schedule your design session*</label>
      <button class="pill dark" type="submit">Get in Touch</button>
      <p class="form-note" aria-live="polite"></p>
    </form>
    <div class="socials">
${socials.map(([n, u]) => `      <a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join("\n")}
    </div>
    <div class="contact-info">
      <h2>Let's Talk</h2>
      <p><b>Call:</b> <a href="tel:${esc(site.phone.replace(/\s/g, ""))}">${esc(site.phone)}</a></p>
      <p><b>WhatsApp:</b> <a href="${WA_LINK}" target="_blank" rel="noopener">Message us</a></p>
      <p><b>Email:</b> <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>
      <p><b>Address:</b> ${esc(site.address)}</p>
    </div>
  </div>
</footer>
<script>
function sendEnquiry(e) {
  e.preventDefault();
  const email = e.target.email.value;
  const body = encodeURIComponent("Hi Narratives,\\n\\nI'd like to schedule a design session.\\n\\nMy email: " + email);
  window.location.href = "mailto:${esc(site.email)}?subject=" + encodeURIComponent("Design session enquiry") + "&body=" + body;
  e.target.querySelector('.form-note').textContent = "Opening your email app…";
  return false;
}
document.querySelectorAll('.nav a').forEach(a => a.addEventListener('click', () => document.querySelector('.nav').classList.remove('open')));
</script>
</body>
</html>
`;
}

// ---------- home page ----------
function card(p, i) {
  return `    <a class="card${i < 2 ? "" : " short"}" href="/projects/${p.slug}">
      ${img(p.card_image, `${p.title} — ${p.category}`)}
      <span class="num">${pad(p.order || i + 1)}</span>
      <div class="glass"><h3>${esc(p.category)}</h3><div class="size">${esc(p.size)}</div>${p.card_text ? `<p>${lines(p.card_text)}</p>` : ""}<span class="view">View project &rarr;</span></div>
    </a>`;
}

function homePage() {
  const cards = projects.map(card);
  const tagline = `    <div class="creating"><p>${lines(site.work_tagline)}</p></div>`;
  cards.splice(Math.min(4, cards.length), 0, tagline);

  const svc = (services.services || []).map(
    (s, i) => `    <div class="svc"><small>${esc(s.details)}</small>${img(s.image, "", { sizes: "300px" })}<h3>${esc(s.title)}</h3><span class="n">${pad(i + 1)}.</span></div>`
  );
  if (services.feature_image) {
    svc.splice(Math.min(3, svc.length), 0, `    <div class="svc svc-photo">${img(services.feature_image, "Material samples", { sizes: "(max-width: 900px) 100vw, 25vw" })}</div>`);
  }

  const tcard = (t) => `<blockquote class="t-card">“${esc(t.quote)}”<cite>-${esc(t.name)}</cite></blockquote>`;
  // Balance the two columns by text length.
  const colA = [], colB = [];
  let lenA = 0, lenB = 0;
  for (const t of testimonials) {
    const n = (t.quote || "").length + 200;
    if (lenA <= lenB) { colA.push(t); lenA += n; } else { colB.push(t); lenB += n; }
  }

  const ld = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: "Narratives Space Technical Services LLC",
    alternateName: "Narratives",
    url: SITE_URL,
    image: SITE_URL + site.hero_image,
    logo: SITE_URL + "/images/logo.webp",
    description: site.seo_description,
    telephone: "+" + site.whatsapp_number,
    email: site.email,
    address: { "@type": "PostalAddress", streetAddress: site.address, addressLocality: "Dubai", addressCountry: "AE" },
    sameAs: [site.instagram, site.linkedin, site.facebook].filter(Boolean),
  };
  const heroSm = site.hero_image.replace(/(\.\w+)$/, "-sm$1");
  const preload = fs.existsSync(path.join(STATIC, heroSm))
    ? `<link rel="preload" as="image" href="${heroSm}" imagesrcset="${heroSm} 800w, ${site.hero_image} ${imageWidth(path.join(STATIC, site.hero_image))}w" imagesizes="100vw" fetchpriority="high">`
    : `<link rel="preload" as="image" href="${site.hero_image}" fetchpriority="high">`;

  return (
    head({
      title: site.seo_title,
      desc: site.seo_description,
      urlPath: "/",
      image: site.hero_image,
      extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n${preload}`,
    }) +
    `
<header class="logo-band" id="top">
  <img src="/images/logo.webp" alt="narratives — Space Technical Services LLC">
</header>

<main>
<section class="hero">
  ${img(site.hero_image, "Narratives interior", { sizes: "100vw", lazy: false, priority: true })}
  <div class="hero-glass">
    <h1>${esc(site.hero_heading)}</h1>
    <div class="hero-bottom">
      <p>${esc(site.hero_text)}</p>
      <a class="pill" href="#our-work">Discover</a>
    </div>
  </div>
  <a class="pill talk" href="${WA_LINK}" target="_blank" rel="noopener" aria-label="Let's Talk on WhatsApp">${WA_ICON}Let's Talk</a>
</section>

<section class="founder" id="what-we-are">
  ${img(site.founder_image, "From the founder", { sizes: "(max-width: 900px) 100vw, 355px" })}
  <div>
    <h2>FROM<br>THE<br>FOUNDER</h2>
${(site.founder_paragraphs || []).map((p) => `    <p>${esc(p)}</p>`).join("\n")}
    <p class="quote-script">"${lines(site.founder_quote)}"</p>
  </div>
</section>

<section class="work" id="our-work">
  <div class="work-grid">
${cards.join("\n")}
  </div>
</section>

<section class="stats" id="stats">
  ${img(site.stats_image, "", { sizes: "100vw" })}
  <div class="stats-inner">
    <h2>${esc(site.stats_heading)}</h2>
    <p>${esc(site.stats_text)}</p>
    <div class="stat-row">
${(site.stats || []).map((s) => `      <div class="stat"><b>${esc(s.number)}</b><span>${esc(s.label)}</span></div>`).join("\n")}
    </div>
  </div>
</section>

<section class="services" id="what-we-do">
  <h2>What We Do</h2>
  <div class="svc-grid">
${svc.join("\n")}
  </div>
</section>

<section class="testimonials" id="client-feedback">
  <h2>Testimonials</h2>
  <div class="t-grid">
    <div class="t-col">${colA.map(tcard).join("")}</div>
    <div class="t-col">${colB.map(tcard).join("")}</div>
  </div>
</section>
</main>
` +
    footer()
  );
}

// ---------- project pages ----------
function projectPage(p) {
  const heroes = (p.hero_images || []).filter(Boolean);
  const hero =
    heroes.length > 1
      ? `<div class="p-hero-split">${heroes.map((h) => img(h, p.title, { lazy: false })).join("")}</div>`
      : img(heroes[0], p.title, { cls: "p-hero", sizes: "100vw", lazy: false, priority: true });
  return (
    head({
      title: `${p.title} | Narratives`,
      desc: `${p.title} — ${p.subtitle}. Interior design by Narratives, Dubai.`,
      urlPath: `/projects/${p.slug}`,
      image: heroes[0] || site.hero_image,
    }) +
    `
<main>
<header class="p-head">
  <h1>${esc(p.title)}</h1>
  <h2>${esc(p.subtitle)}</h2>
</header>
${hero}
<section class="p-about">
  <h2>About the Project</h2>
  <div class="p-about-row">
    <div>
      ${p.quote ? `<p class="quote-script">“${lines(p.quote)}”</p>` : ""}
      <p class="lead">${lines(p.intro)}</p>
    </div>
    ${img(p.side_image, `${p.title} detail`, { sizes: "(max-width: 900px) 100vw, 310px" })}
  </div>
</section>
<section class="p-bottom">
  ${img(p.bottom_image, `${p.title} interior`)}
  <p>${lines(p.text_1)}</p>
  <p>${lines(p.text_2)}</p>
</section>
<a class="pill dark back" href="/#our-work">← All projects</a>
</main>
` +
    footer()
  );
}

// ---------- write ----------
fs.rmSync(OUT, { recursive: true, force: true });
copyDir(STATIC, OUT);
fs.writeFileSync(path.join(OUT, "index.html"), homePage());
fs.mkdirSync(path.join(OUT, "projects"), { recursive: true });
for (const p of projects) fs.writeFileSync(path.join(OUT, "projects", `${p.slug}.html`), projectPage(p));

const urls = ["/", ...projects.map((p) => `/projects/${p.slug}`)];
fs.writeFileSync(
  path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE_URL}${u}</loc></url>`).join("\n")}\n</urlset>\n`
);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`Built ${projects.length} projects into dist/`);

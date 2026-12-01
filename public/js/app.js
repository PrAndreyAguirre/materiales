(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (/^(https?:|mailto:|pdfs\/|videos\/|img\/)/.test(u) ? u : "#");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
  };

  /* ---------- intro (siempre se quita, aunque algo falle) ---------- */
  setTimeout(() => document.body.classList.remove("is-loading"), reduced ? 0 : 1500);

  /* ---------- tema día / noche ---------- */
  function setTheme(t) {
    document.body.dataset.theme = t;
    $("themeLabel").textContent = t === "dark" ? "De día" : "De noche";
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t === "dark" ? "#0f0a07" : "#f6eddc";
    store.set("theme", t);
  }
  setTheme(store.get("theme") === "light" ? "light" : "dark");
  $("themeBtn").addEventListener("click", () => setTheme(document.body.dataset.theme === "dark" ? "light" : "dark"));

  /* ---------- menú ---------- */
  const overlay = $("overlay"), menuBtn = $("menuBtn");
  function toggleMenu(open) {
    overlay.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", open);
    document.body.style.overflow = open ? "hidden" : "";
  }
  menuBtn.addEventListener("click", () => toggleMenu(!overlay.classList.contains("open")));
  overlay.addEventListener("click", (e) => { if (e.target.closest("a")) toggleMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleMenu(false); });
  $("year").textContent = new Date().getFullYear();

  /* ---------- luz que sigue al mouse (solo con mouse) ---------- */
  const glow = $("cursorGlow");
  if (!reduced && window.matchMedia("(hover: hover)").matches) {
    document.body.classList.add("has-pointer");
    let gx = 0, gy = 0, tx = 0, ty = 0;
    window.addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; });
    (function loop() {
      gx += (tx - gx) * 0.08; gy += (ty - gy) * 0.08;
      glow.style.transform = `translate(${gx}px,${gy}px)`;
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- portada: la luz crece y la cita se revela con el scroll ---------- */
  const hero = document.querySelector(".hero");
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  let words = [];
  function onScroll() {
    const max = hero.offsetHeight - window.innerHeight;
    const p = clamp01(window.scrollY / Math.max(1, max));
    hero.style.setProperty("--p", p.toFixed(4));
    hero.style.setProperty("--t", (1 - clamp01((p - 0.34) / 0.14)).toFixed(3));
    const q = clamp01((p - 0.46) / 0.42);
    const n = words.length;
    words.forEach((w, i) => { w.style.opacity = (0.07 + 0.93 * clamp01(q * n - i)).toFixed(3); });
    $("quote").classList.toggle("done", q > 0.98);
  }
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); }
  }, { passive: true });
  window.addEventListener("resize", onScroll);

  /* ---------- partículas de luz (calma) ---------- */
  (function motes() {
    if (reduced) return;
    const cv = $("motes"), ctx = cv.getContext("2d");
    let W, H, dots = [];
    function size() {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      const n = W < 700 ? 26 : 48;
      dots = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8, v: 0.1 + Math.random() * 0.28, a: 0.15 + Math.random() * 0.5, ph: Math.random() * 6.28 }));
    }
    size(); window.addEventListener("resize", size);
    let t = 0;
    (function frame() {
      t += 0.01; ctx.clearRect(0, 0, W, H);
      const rgb = document.body.dataset.theme === "dark" ? "255,190,110" : "184,80,47";
      for (const d of dots) {
        d.y -= d.v; d.x += Math.sin(t + d.ph) * 0.25;
        if (d.y < -6) { d.y = H + 6; d.x = Math.random() * W; }
        ctx.beginPath(); ctx.fillStyle = `rgba(${rgb},${(d.a * (0.6 + 0.4 * Math.sin(t * 2 + d.ph))).toFixed(3)})`;
        ctx.arc(d.x, d.y, d.r, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(frame);
    })();
  })();

  /* ---------- aparición al hacer scroll ---------- */
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      }), { threshold: 0.12 })
    : null;
  const watch = (root) => root.querySelectorAll(".reveal, .bars").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));

  /* ---------- contenido ---------- */
  fetch("content.json", { cache: "no-cache" }).then((r) => r.json()).then(build).catch(() => {
    $("areas").innerHTML = "<p class='empty' style='padding:120px 20px'>No se pudo cargar el contenido.</p>";
  });

  function build(data) {
    const s = data.site || {};
    document.title = s.title + " – " + (s.subtitle || "");
    $("brand").textContent = (s.title || "").replace(/^Pr\.\s*/i, "");
    $("footer-name").textContent = s.title || "";
    $("footer-org").textContent = s.org || "";
    $("intro-text").textContent = s.intro || "";
    $("lede").textContent = s.intro || "";
    $("verse").textContent = s.verse || "";
    if (s.photo) $("photo").src = s.photo; else $("photo").remove();
    if (s.signature) $("signature").src = s.signature; else $("signature").remove();

    // Título: "Heme aquí, envíame a mí" → dos líneas grandes + subtítulo en caligrafía
    const parts = String(s.tagline || "").split(/,\s*/);
    const words = (parts[0] || "").split(" ").filter(Boolean).slice(0, 3);
    $("title").setAttribute("aria-label", parts[0] || "");
    $("title").innerHTML = words.map((w) =>
      `<span class="line"><span><span class="script">${esc(w[0])}</span><span class="serif">${esc(w.slice(1))}</span></span></span>`).join("");
    $("tagline2").textContent = parts.slice(1).join(", ");

    // Cita
    const qd = s.quote || {};
    if (qd.text) {
      $("quoteText").innerHTML = String(qd.text).split(/\s+/).map((w) => `<span class="w">${esc(w)}</span>`).join(" ");
      $("quoteCite").textContent = qd.author || "";
      words = Array.from(document.querySelectorAll("#quoteText .w"));
    } else { $("quote").remove(); }

    const areas = data.areas || [];
    $("stat-pdfs").textContent = areas.reduce((n, a) => n + (a.materials || []).length, 0);

    // Capítulos
    $("areas").innerHTML = areas.map((a, i) => {
      const links = (a.links || []).map((l) =>
        `<a class="pill" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)} <span>→</span></a>`).join("");
      const img = a.image ? `<img class="area-img" src="${esc(safeUrl(a.image))}" alt="">` : "";
      const mats = (a.materials || []).map((m, j) => `
        <li>
          <span class="n">${String(j + 1).padStart(2, "0")}</span>
          <a class="t" href="${esc(safeUrl(m.file))}" target="_blank" rel="noopener"><b>${esc(m.title)}</b><small>${esc(m.description)}</small></a>
          <a class="dl" href="${esc(safeUrl(m.file))}" download>Descargar ↓</a>
        </li>`).join("");
      const list = mats ? `<ul class="list">${mats}</ul>` : `<p class="empty">Pronto, aquí aparecerá el material de cada semana.</p>`;
      return `<section class="chapter" id="${esc(a.id)}">
        <div class="chapter-head reveal">
          <span class="num">${String(i + 1).padStart(2, "0")}</span>
          <p class="kicker">${esc(a.icon)} Capítulo ${i + 1}</p>
          <h2>${esc(a.title)}</h2>
          ${img}<p>${esc(a.description)}</p>${links}
        </div>
        <div class="chapter-body reveal">${list}</div>
      </section>`;
    }).join("");

    // Videos
    const vids = data.videos || [];
    if (!vids.length) {
      $("videos-grid").innerHTML = `<p class="empty">Pronto compartiré aquí mis videos cortos.</p>`;
    } else {
      $("videos-grid").innerHTML = vids.map((v) => {
        let media;
        if (v.type === "youtube") {
          media = `<img loading="lazy" alt="" src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg"><button class="play" data-yt="${esc(v.id)}" aria-label="Reproducir"><span>▶</span></button>`;
        } else if (v.type === "vimeo") {
          media = `<iframe loading="lazy" src="https://player.vimeo.com/video/${esc(v.id)}" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>`;
        } else {
          media = `<video controls playsinline preload="metadata" src="${esc(safeUrl(v.file))}"></video>`;
        }
        return `<article class="vcard"><div class="vwrap">${media}</div><div class="vinfo"><h3>${esc(v.title)}</h3><p>${esc(v.description)}</p></div></article>`;
      }).join("");
    }
    $("videos-grid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-yt]");
      if (!b) return;
      b.parentElement.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    });
    const social = data.social || [];
    $("social").innerHTML = social.length
      ? "Más videos en: " + social.map((x) => `<a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("")
      : "";

    // Galería de fotos (opcional)
    const gal = data.gallery || [];
    if (gal.length) {
      $("momentos").hidden = false;
      $("gallery-strip").innerHTML = gal.map((g) =>
        `<figure><img loading="lazy" src="${esc(safeUrl(g.src))}" alt="${esc(g.caption || "")}">${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ""}</figure>`).join("");
    }

    // Contacto
    const contact = [];
    if (s.email) contact.push(`Escríbeme a <a href="mailto:${esc(s.email)}"><strong>${esc(s.email)}</strong></a>`);
    if (s.whatsapp) contact.push(`o por <a href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener"><strong>WhatsApp</strong></a>`);
    $("contact-text").innerHTML = contact.join(" ");

    watch(document);
    onScroll();
    loadVisits();
  }

  /* ---------- visitas por ciudad ---------- */
  async function loadVisits() {
    try {
      if (!sessionStorage.getItem("visited")) {
        const r = await fetch("/api/visit", { method: "POST" });
        if (r.ok) sessionStorage.setItem("visited", "1");
      }
      const st = await (await fetch("/api/stats", { cache: "no-store" })).json();
      $("stat-total").textContent = st.total;
      $("visitCount").textContent = st.total;
      $("stat-cities").textContent = st.cities.length;
      $("visits-note").textContent = st.cities.length ? "Estas son las ciudades desde donde nos han visitado:" : "Aún no hay visitas registradas.";
      const max = Math.max(1, ...st.cities.map((c) => c.count));
      $("city-list").innerHTML = st.cities.slice(0, 30).map((c) =>
        `<li><i style="width:${(c.count / max) * 100}%"></i><span>${esc(c.city)}${c.country ? ", " + esc(c.country) : ""}</span><strong>${c.count}</strong></li>`).join("");
    } catch (e) {
      $("visits-note").textContent = "El contador de visitas se activa cuando el sitio está publicado.";
    }
  }
})();

(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => { u = String(u || ""); return /^\s*(javascript|data):/i.test(u) ? "#" : u; };

  // intro
  setTimeout(() => document.body.classList.remove("is-loading"), 2200);
  $("year").textContent = new Date().getFullYear();

  // menú
  const overlay = $("overlay"), btn = $("menuBtn");
  function toggleMenu(open) {
    overlay.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open);
    btn.querySelector("span").textContent = open ? "CERRAR" : "MENÚ";
  }
  btn.addEventListener("click", () => toggleMenu(!overlay.classList.contains("open")));
  overlay.addEventListener("click", (e) => { if (e.target.closest("a")) toggleMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggleMenu(false); });

  // cursor (solo con ratón)
  const cur = $("cursor");
  if (matchMedia("(hover:hover) and (pointer:fine)").matches) {
    document.body.classList.add("has-pointer");
    addEventListener("mousemove", (e) => { cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, { passive: true });
    document.addEventListener("mouseover", (e) => cur.classList.toggle("big", !!e.target.closest("a,button")));
  }

  // palabras que se "encienden" al desplazarse
  let scrubs = [];
  function prepScrub(el) {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const f = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((t) => {
            if (!t) return;
            if (/^\s+$/.test(t)) f.appendChild(document.createTextNode(t));
            else { const sp = document.createElement("span"); sp.className = "w"; sp.textContent = t; f.appendChild(sp); }
          });
          n.replaceWith(f);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
  }
  function onScroll() {
    const vh = innerHeight;
    scrubs.forEach((el) => {
      const ws = el.querySelectorAll(".w");
      if (!ws.length) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.88 - r.top) / (vh * 0.55 + Math.min(r.height, vh * 0.6))));
      const n = p * ws.length;
      ws.forEach((w, i) => { w.style.color = i < n ? "var(--text)" : ""; });
    });
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  // el cursor "enciende" las palabras al pasar
  document.addEventListener("mouseover", (e) => {
    const w = e.target.closest && e.target.closest(".scrub .w");
    if (!w) return;
    w.classList.add("hot");
    clearTimeout(w._t);
    w._t = setTimeout(() => w.classList.remove("hot"), 900);
  });

  // música de fondo (YouTube, oculta). Empieza con el primer toque o clic.
  const SONG = "tj1FpWQsyCg";
  const mbtn = $("musicBtn");
  let player = null, ready = false, want = false, userOff = false;
  function setUI(on) { mbtn.classList.toggle("on", on); mbtn.setAttribute("aria-pressed", on); mbtn.setAttribute("aria-label", on ? "Pausar música" : "Activar música"); mbtn.querySelector("span").textContent = on ? "SONANDO" : "MÚSICA"; }
  function play() { want = true; if (ready) { try { player.playVideo(); } catch (e) {} } setUI(true); }
  function pause() { want = false; if (ready) { try { player.pauseVideo(); } catch (e) {} } setUI(false); }
  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player("ytmusic", {
      width: "200", height: "200", videoId: SONG,
      playerVars: { autoplay: 0, controls: 0, loop: 1, playlist: SONG, playsinline: 1, rel: 0, modestbranding: 1 },
      events: { onReady: () => { ready = true; try { player.setVolume(30); } catch (e) {} if (want) play(); },
        onStateChange: (e) => { if (e.data === 0) try { player.playVideo(); } catch (x) {} } },
    });
  };
  const tag = document.createElement("script"); tag.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(tag);
  mbtn.addEventListener("click", (e) => { e.stopPropagation(); if (mbtn.classList.contains("on")) { userOff = true; pause(); } else { userOff = false; play(); } });
  const first = () => { if (!userOff && !want) play(); ["pointerdown", "touchend", "keydown"].forEach((t) => removeEventListener(t, first, true)); };
  ["pointerdown", "touchend", "keydown"].forEach((t) => addEventListener(t, first, true));

  // aparecer al entrar
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.08 }) : null;
  const watch = (root) => root.querySelectorAll(".reveal").forEach((el) => io ? io.observe(el) : el.classList.add("in"));

  fetch("content.json", { cache: "no-cache" }).then((r) => r.json()).then(build).catch(() => {
    $("areas").innerHTML = "<p class='empty'>No se pudo cargar el contenido.</p>";
  });

  function build(data) {
    const s = data.site || {};
    const areas = data.areas || [];
    document.title = (s.title || "") + " – " + (s.subtitle || "");
    $("brand").textContent = (s.title || "").replace(/^Pr\.\s*/i, "").toUpperCase();
    $("footer-name").textContent = s.title || "";
    $("footer-org").textContent = s.org || "";
    $("kicker").textContent = s.kicker || "PASTOR";
    if (s.photo) $("photo").src = s.photo; else $("photo").remove();
    if (s.signature) $("signature").src = s.signature;

    // nombre en trama de puntos, una palabra por línea
    const nm = (s.title || "").replace(/^Pr\.\s*/i, "").split(/\s+/).filter(Boolean);
    $("name").setAttribute("aria-label", nm.join(" "));
    $("name").innerHTML = nm.map((w) => `<span class="ln" aria-hidden="true"><span class="dots">${esc(w)}</span></span>`).join("");

    // frase: acento en la segunda parte
    const parts = String(s.tagline || "").split(/,\s*/);
    $("tagline").innerHTML = esc(parts[0] || "") + (parts[1] ? ", <b>" + esc(parts[1]) + "</b>" : "");
    $("role").textContent = s.role || s.subtitle || "";
    $("meta").textContent = [s.org, s.verse].filter(Boolean).join(" · ");

    // sobre mí
    $("about-text").textContent = s.about || s.intro || "";
    $("tags").innerHTML = (s.tags || []).map((t) => `<span>${esc(t)}</span>`).join("");
    const pdfs = areas.reduce((n, a) => n + (a.materials || []).filter((m) => !m.folder).length, 0);
    $("stats").innerHTML = [
      ["pdfs", pdfs, "materiales para descargar"],
      ["clases", 18, "clases Hineni 2027"],
      ["total", "–", "visitas"],
      ["cities", "–", "ciudades"],
    ].map((x) => `<div><strong id="stat-${x[0]}">${x[1]}</strong><span>${x[2]}</span></div>`).join("");

    // cita
    const qd = s.quote || {};
    if (qd.text) { $("quoteText").textContent = qd.text; $("quoteCite").textContent = qd.author || ""; }
    else $("cita").remove();

    // materiales por área: tarjetas con vista previa y "ver más"
    const LIM = 4;
    $("areas").innerHTML = areas.map((a, i) => {
      const links = (a.links || []).map((l) =>
        `<a class="pill" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label)} →</a>`).join("");
      const img = a.image ? `<img src="${esc(safeUrl(a.image))}" alt="">` : "";
      const ms = a.materials || [];
      const cards = ms.map((m, j) => {
        const thumb = m.thumb
          ? `<img loading="lazy" alt="Vista previa de ${esc(m.title)}" src="${esc(safeUrl(m.thumb))}">`
          : `<span class="ph"><b>${String(j + 1).padStart(2, "0")}</b><i>${m.folder ? "CARPETA" : "PDF"}</i></span>`;
        const btn = m.folder
          ? `<a class="dl" href="${esc(safeUrl(m.file))}" target="_blank" rel="noopener">ABRIR CARPETA ↗</a>`
          : `<a class="dl" href="${esc(safeUrl(m.file))}" download>DESCARGAR ↓</a>`;
        return `<li class="card"${j >= LIM ? " hidden data-extra" : ""}>
          <a class="thumb" href="${esc(safeUrl(m.file))}" target="_blank" rel="noopener">${thumb}</a>
          <div class="cbody"><b>${esc(m.title)}</b><small>${esc(m.description)}</small>${btn}</div>
        </li>`;
      }).join("");
      const list = ms.length ? `<ul class="cards">${cards}</ul>` + (ms.length > LIM ? `<button class="more" data-more>VER MÁS · ${ms.length - LIM} ↓</button>` : "")
        : `<p class="empty">Pronto, aquí aparecerá el material de cada semana.</p>`;
      return `<article class="area reveal" id="${esc(a.id)}">
        <div class="area-head"><span class="area-no">${String(i + 1).padStart(2, "0")}</span>
          <h3 class="area-title">${esc(a.title)}</h3>
          <div class="area-sub">${img}<p>${esc(a.description)}</p>${ms.length ? `<span class="count">${ms.length} ${ms.some((m) => m.folder) ? "CARPETAS" : "PDF"}</span>` : ""}</div>
        </div>${links}${list}</article>`;
    }).join("");
    $("areas").addEventListener("click", (e) => {
      const b = e.target.closest("[data-more]");
      if (!b) return;
      const ul = b.previousElementSibling, open = b.dataset.open !== "1";
      ul.querySelectorAll("[data-extra]").forEach((li) => (li.hidden = !open));
      b.dataset.open = open ? "1" : "0";
      const extra = ul.querySelectorAll("[data-extra]").length;
      b.textContent = open ? "VER MENOS ↑" : `VER MÁS · ${extra} ↓`;
      if (!open) b.closest(".area").scrollIntoView({ block: "start" });
    });

    // videos
    const vids = data.videos || [];
    $("videos-grid").innerHTML = !vids.length ? `<p class="empty">Pronto compartiré aquí mis videos cortos.</p>` : vids.map((v) => {
      let media, cls = "", src, link = "";
      if (v.type === "youtube") {
        const th = `https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg`;
        cls = " yt"; src = "YouTube · Pr. Andrey Aguirre";
        media = `<img class="bg" loading="lazy" alt="" src="${th}"><div class="mid"><div class="clip"><img loading="lazy" alt="" src="${th}"><button class="play" data-yt="${esc(v.id)}" aria-label="Reproducir"><span>▶</span></button></div></div><div class="cap"><b>${esc(v.title)}</b></div>`;
        link = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
      } else if (v.type === "instagram") {
        src = "Instagram · @ministro_andrey";
        media = `<iframe loading="lazy" src="https://www.instagram.com/p/${encodeURIComponent(v.id)}/embed" scrolling="no" allowtransparency="true" allowfullscreen></iframe>`;
        link = `https://www.instagram.com/p/${encodeURIComponent(v.id)}/`;
      } else if (v.type === "vimeo") { src = v.title || "Vimeo"; media = `<iframe loading="lazy" src="https://player.vimeo.com/video/${esc(v.id)}" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>`; }
      else { src = v.title || "Video"; media = `<video controls playsinline preload="metadata" src="${esc(safeUrl(v.file))}"></video>`; }
      const open = link ? `<a class="vlink" href="${link}" target="_blank" rel="noopener">${v.type === "youtube" ? "Ver en YouTube" : "Abrir en Instagram"} ↗</a>` : "";
      return `<article class="vcard${cls}"><div class="vwrap${cls}">${media}</div><div class="vinfo"><p>${esc(src)}</p>${open}</div></article>`;
    }).join("");
    $("videos-grid").addEventListener("click", (e) => {
      const b = e.target.closest("[data-yt]");
      if (!b) return;
      userOff = true; pause();
      b.parentElement.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    });
    const social = data.social || [];
    $("social").innerHTML = social.length ? "Más videos en: " + social.map((x) => `<a href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener">${esc(x.label)}</a>`).join("") : "";

    // galería
    const gal = data.gallery || [];
    if (gal.length) {
      $("momentos").hidden = false;
      $("gallery-strip").innerHTML = gal.map((g) => `<figure><img loading="lazy" src="${esc(safeUrl(g.src))}" alt="${esc(g.caption || "")}">${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ""}</figure>`).join("");
    }

    // contacto
    const c = [];
    if (s.email) c.push(`Escríbeme a <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`);
    if (s.whatsapp) c.push(`o por <a href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>`);
    $("contact-text").innerHTML = c.join(" ");

    document.querySelectorAll(".scrub").forEach((el) => { prepScrub(el); scrubs.push(el); });
    watch(document);
    onScroll();
    loadVisits();
  }

  async function loadVisits() {
    try {
      if (!sessionStorage.getItem("visited")) {
        const r = await fetch("/api/visit", { method: "POST" });
        if (r.ok) sessionStorage.setItem("visited", "1");
      }
      const st = await (await fetch("/api/stats", { cache: "no-store" })).json();
      $("stat-total").textContent = st.total;
      $("stat-cities").textContent = st.cities.length;
      $("visits-note").textContent = st.cities.length ? "Ciudades desde donde nos han visitado:" : "Aún no hay visitas registradas.";
      const max = Math.max(1, ...st.cities.map((c) => c.count));
      $("city-list").innerHTML = st.cities.slice(0, 30).map((c) =>
        `<li><i style="width:${(c.count / max) * 100}%"></i><span>${esc(c.city)}${c.country ? ", " + esc(c.country) : ""}</span><strong>${c.count}</strong></li>`).join("");
      requestAnimationFrame(() => $("city-list").classList.add("in"));
    } catch (e) {
      $("visits-note").textContent = "El contador de visitas se activa cuando el sitio está publicado.";
    }
  }
})();

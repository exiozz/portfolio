/*
 * Exiozz — animations partagées par index.html et shop.html.
 * Titres révélés mot à mot, images dévoilées au scroll, lumière qui suit la souris sur les cartes,
 * barre de progression, parallaxe.
 * Tout est coupé si le visiteur a demandé « moins d'animations » dans son système.
 */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const root = document.documentElement;
  root.classList.add("motion");

  /* Séquenceur : tout ce qui entre à l'écran passe par une seule file, trié dans l'ordre de la page,
     et apparaît l'un après l'autre. Kicker, titre, texte, boutons puis cartes se suivent toujours. */
  const clsOf = el => el.classList.contains("pop") ? "popped" : el.classList.contains("reveal") ? "shown" : "in";
  const queue = [];
  let busy = false, open = false;
  function reveal(el) {
    if (reduce) { el.classList.add(clsOf(el)); return; }
    if (el.classList.contains(clsOf(el)) || queue.includes(el)) return;
    queue.push(el);
    queue.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    pump();
  }
  function pump() {
    if (busy || !open || !queue.length) return;
    busy = true;
    const el = queue.shift(), cls = clsOf(el);
    el.classList.add(cls);
    // Une fois arrivée, la carte retrouve ses transitions normales (survol sans retard)
    if (cls === "popped") setTimeout(() => el.classList.add("settled"), 1000);
    // Écart court quand beaucoup d'éléments attendent (scroll rapide), plus large après un titre
    const gap = queue.length > 6 ? 30 : queue.length > 3 ? 60 : el.classList.contains("split") ? 150 : 95;
    setTimeout(() => { busy = false; pump(); }, gap);
  }
  // La file attend la fin de l'écran de chargement (accueil) avant de démarrer
  (window.IntroGate || Promise.resolve()).then(() => { open = true; pump(); });
  window.Motion = { reveal };
  (window.MotionPending || []).forEach(reveal);

  /* Blocs collants (FAQ, contact, avis) : un bloc plus haut que l'écran colle par le bas,
     pour qu'on puisse toujours le lire en entier */
  const fitEls = [...document.querySelectorAll(".faq-side, .contact-grid > .box")];
  const fit = () => fitEls.forEach(el => el.style.setProperty("--fit", `${innerHeight - el.offsetHeight - 24}px`));
  if (window.ResizeObserver) { const ro = new ResizeObserver(fit); fitEls.forEach(el => ro.observe(el)); }
  addEventListener("resize", fit); fit();

  if (reduce) { root.classList.add("no-motion"); return; }

  /* Barre de progression de lecture */
  const bar = document.createElement("div");
  bar.className = "scroll-bar"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  const nav = document.querySelector(".nav");
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const max = root.scrollHeight - innerHeight, y = scrollY;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      nav && nav.classList.toggle("scrolled", y > 24);
      parallax(y);
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true });

  /* Titres : chaque mot monte depuis un masque, l'un après l'autre */
  const splitWords = el => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const parts = n.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach(p => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
            const w = document.createElement("span"); w.className = "w";
            const inner = document.createElement("span"); inner.textContent = p; inner.style.setProperty("--wi", i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(el);
    el.classList.add("split");
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    el.querySelectorAll(".w").forEach(w => w.setAttribute("aria-hidden", "true"));
  };
  document.querySelectorAll(".big, .title, .about-name, .custom h2").forEach(splitWords);
  // Titres sans .rv (ex. bloc « custom » du shop) : on les déclenche nous-mêmes
  const wIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { reveal(e.target); wIO.unobserve(e.target); } }), { threshold: .2 });
  document.querySelectorAll(".split:not(.rv)").forEach(el => wIO.observe(el));

  /* Images : dévoilées par un rideau et un léger zoom arrière quand elles arrivent à l'écran */
  const revealSel = ".pcard-img, .gallery > button, .d-gal-main";
  const iIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { reveal(e.target); iIO.unobserve(e.target); } }), { threshold: .15, rootMargin: "0px 0px -40px 0px" });
  const watchImgs = () => document.querySelectorAll(revealSel).forEach(el => { if (el.classList.contains("reveal")) return; el.classList.add("reveal"); iIO.observe(el); });
  watchImgs();

  /* Grilles remplies en JS (projets, tarifs, stack, FAQ) : les cartes arrivent l'une après l'autre */
  const popSel = ".proj-grid > *, .plans > *, .stack > .tech, .faq-list > .qa";
  const pIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { reveal(e.target); pIO.unobserve(e.target); } }), { threshold: .12, rootMargin: "0px 0px -30px 0px" });
  const watchPops = () => document.querySelectorAll(popSel).forEach(el => {
    if (el.classList.contains("pop")) return;
    el.classList.add("pop"); pIO.observe(el);
  });
  watchPops();

  /* Onglets du portfolio : les cartes du nouvel onglet rejouent leur entrée, dans l'ordre */
  document.addEventListener("click", e => {
    const t = e.target.closest && e.target.closest("[data-tab]"); if (!t) return;
    const panel = document.getElementById("p-" + t.dataset.tab); if (!panel || !panel.hidden) return;
    const items = [...panel.querySelectorAll(".pop, .reveal")];
    items.forEach(el => el.classList.remove("popped", "settled", "shown"));
    // Le panneau apparaît 220 ms après le clic (voir showTab dans index.html)
    setTimeout(() => items.forEach(reveal), 240);
  });

  // Contenu ajouté plus tard (galerie, coulisses, catalogue…)
  new MutationObserver(() => { clearTimeout(watchImgs.t); watchImgs.t = setTimeout(() => { watchImgs(); watchPops(); }, 60); }).observe(document.body, { childList: true, subtree: true });

  /* Parallaxe douce dans le haut de page */
  const para = [...document.querySelectorAll("[data-parallax]")];
  function parallax(y) {
    if (y > innerHeight * 1.5) return;
    para.forEach(el => { el.style.transform = `translate3d(0, ${(y * +el.dataset.parallax).toFixed(1)}px, 0)`; });
  }
  onScroll();

  /* Aide au scroll : quand on s'arrête près du début d'une section, la page s'y cale en douceur.
     Au milieu d'un long bloc (loin de tout début de section), on ne touche à rien. */
  const snapSecs = [...document.querySelectorAll(".hero, main > section.sec")];
  let snapRaf = 0, snapIdle = 0, byUser = false;
  const cancelSnap = () => { cancelAnimationFrame(snapRaf); snapRaf = 0; };
  // Toute action de la personne reprend la main tout de suite
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach(t => addEventListener(t, () => { cancelSnap(); byUser = true; }, { passive: true }));
  const glideTo = y => {
    const from = scrollY, dist = y - from, dur = Math.min(750, 420 + Math.abs(dist) * 1.2), t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / dur);
      scrollTo({ top: from + dist * (1 - Math.pow(1 - t, 4)), behavior: "instant" });
      snapRaf = t < 1 ? requestAnimationFrame(step) : 0;
    };
    snapRaf = requestAnimationFrame(step);
  };
  const trySnap = () => {
    if (!byUser || snapRaf || root.style.overflow === "hidden" || document.querySelector(".modal.open, .drawer.open, .cmdk.open, .game.open")) return;
    byUser = false;
    const zone = innerHeight * .22;
    let best = null;
    snapSecs.forEach(s => {
      if (s.hidden || !s.offsetHeight) return;
      const d = s.getBoundingClientRect().top;
      if (Math.abs(d) < zone && (best === null || Math.abs(d) < Math.abs(best))) best = d;
    });
    if (best !== null && Math.abs(best) > 2) glideTo(scrollY + best);
  };
  addEventListener("scroll", () => { if (snapRaf) return; clearTimeout(snapIdle); snapIdle = setTimeout(trySnap, 200); }, { passive: true });

  if (!fine) return;


  /* Lumière qui suit la souris sur les cartes */
  const glowSel = ".pcard, .stat, .plan, .box, .tech, .social, .qs-svc, .adv-door, .offer, .faq-list .qa, .bm-box, .ask, .qs-res";
  document.addEventListener("pointermove", e => {
    const el = e.target.closest && e.target.closest(glowSel); if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
    el.classList.add("glow");
  }, { passive: true });

  /* Inclinaison 3D légère des cartes sous la souris */
  const tiltSel = ".pcard, .stat, .plan, .tech";
  let tilted = null;
  const untilt = el => { el.classList.remove("tilting"); el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); };
  document.addEventListener("pointermove", e => {
    const el = e.target.closest && e.target.closest(tiltSel);
    if (tilted && tilted !== el) { untilt(tilted); tilted = null; }
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    el.style.setProperty("--rx", `${(-py * 6).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(px * 8).toFixed(2)}deg`);
    el.classList.add("tilting"); tilted = el;
  }, { passive: true });
  root.addEventListener("pointerleave", () => { if (tilted) { untilt(tilted); tilted = null; } });

  /* Boutons principaux attirés par la souris */
  document.querySelectorAll(".btn-w, .nav-shop").forEach(b => {
    b.addEventListener("pointermove", e => {
      const r = b.getBoundingClientRect();
      b.style.translate = `${((e.clientX - r.left) / r.width - .5) * 8}px ${((e.clientY - r.top) / r.height - .5) * 6}px`;
    });
    b.addEventListener("pointerleave", () => { b.style.translate = ""; });
  });

})();

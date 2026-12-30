/*
 * Exiozz — adresses propres : les liens internes (#home, #contact…) font défiler la page
 * sans rien ajouter à l'adresse. Les liens reçus avec un # marchent toujours, le # est retiré après l'arrivée.
 */
(() => {
  const target = hash => {
    let id = hash.slice(1);
    try { id = decodeURIComponent(id); } catch (e) { /* adresse mal formée : on garde le texte brut */ }
    return id ? document.getElementById(id) : null;
  };
  const clean = () => { if (target(location.hash)) history.replaceState(history.state, "", location.pathname + location.search); };
  document.addEventListener("click", e => {
    if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href*='#']");
    if (!a || a.target === "_blank" || !a.hash || a.origin !== location.origin || a.pathname !== location.pathname || a.search !== location.search) return;
    const el = target(a.hash); if (!el) return;
    e.preventDefault();
    el.scrollIntoView();
    // Au clavier, la suite de la navigation part de la section choisie
    if (e.detail === 0) { if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1"); el.focus({ preventScroll: true }); }
  });
  addEventListener("hashchange", clean);
  if (document.readyState === "complete") setTimeout(clean, 400); else addEventListener("load", () => setTimeout(clean, 400));
})();

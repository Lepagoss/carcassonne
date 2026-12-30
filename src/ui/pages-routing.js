// GitHub Pages serves static previews; the same-origin online API lives on VPS.
// Keep production and local-development navigation untouched.
(() => {
  const {hostname, pathname, search, hash} = window.location;
  if (hostname !== "lepagoss.github.io" || !pathname.startsWith("/carcassonne/")) return;
  const server = "https://dmitriivps.vps.webdock.cloud";
  const page = pathname.slice("/carcassonne/".length);
  // Old direct links and invitation URLs must also reach the real game server.
  if (page === "lobby.html" || page === "online.html") {
    const target = new URL("/" + page, server);
    target.search = search;
    target.hash = hash;
    window.location.replace(target.href);
    return;
  }
  if (page !== "" && page !== "index.html") return;
  const routes = {
    club: "/lobby.html",
    profile: "/lobby.html#profile",
    room: "/online.html"
  };
  for (const link of document.querySelectorAll("a[data-pages-online]")) {
    const route = link.dataset.pagesOnline;
    if (Object.hasOwn(routes, route)) link.href = new URL(routes[route], server).href;
  }
})();

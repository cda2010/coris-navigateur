function hostLabel(url) {
  try {
    const parsed = new URL(url);
    return parsed.host;
  } catch {
    return url;
  }
}

function renderApp(app, root) {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.className = "tile";
  tile.style.setProperty("--accent", app.accent || "#2563EB");
  tile.setAttribute("aria-label", `Ouvrir ${app.label}`);

  const mono = document.createElement("span");
  mono.className = "mono";
  mono.textContent = app.monogram || app.label.slice(0, 2).toUpperCase();

  const copy = document.createElement("div");
  copy.className = "copy";
  const title = document.createElement("h3");
  title.textContent = app.label;
  const detail = document.createElement("p");
  detail.textContent = app.blurb || app.detail;
  copy.append(title, detail);

  const meta = document.createElement("div");
  meta.className = "meta";
  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = hostLabel(app.url);
  const cta = document.createElement("span");
  cta.className = "cta";
  cta.textContent = "Ouvrir →";
  meta.append(chip, cta);

  tile.append(mono, copy, meta);
  tile.addEventListener("click", () => {
    window.fortexi.open(app.id);
  });
  root.append(tile);
}

const canaux = document.querySelector("#apps-canaux");
const pilotage = document.querySelector("#apps-pilotage");

window.fortexi.listApps().then((apps) => {
  for (const app of apps) {
    const root = app.group === "pilotage" ? pilotage : canaux;
    renderApp(app, root);
  }
});

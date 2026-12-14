/** Adresses déjà servies par les applications. Ce coffre ne les modifie pas. */

export interface ShellApp {
  id: string;
  label: string;
  detail: string;
  /** Court sous-titre affiché sous le libellé. */
  blurb: string;
  /** Regroupement dans le lanceur. */
  group: "canaux" | "pilotage";
  /** Initiales / monogramme de la tuile. */
  monogram: string;
  /** Couleur d'accent de la tuile (hex). */
  accent: string;
  url: string;
  origins: string[];
}

export interface CertificatePin {
  host: string;
  fingerprint: string;
}

export const KEYCLOAK_ORIGINS = [
  "http://localhost:8180",
  "http://127.0.0.1:8180",
];

export const APPS: ShellApp[] = [
  {
    id: "corporate",
    label: "Corporate",
    detail: "Espace entreprise",
    blurb: "Paiements, bénéficiaires, validations",
    group: "canaux",
    monogram: "CO",
    accent: "#2563EB",
    url: "http://127.0.0.1:4210/",
    origins: ["http://127.0.0.1:4210", "http://localhost:4210"],
  },
  {
    id: "agent",
    label: "Agent",
    detail: "Guichet & caisse",
    blurb: "Encaissement, services, affectations",
    group: "canaux",
    monogram: "AG",
    accent: "#00D9C0",
    url: "http://127.0.0.1:4211/",
    origins: ["http://127.0.0.1:4211", "http://localhost:4211"],
  },
  {
    id: "backoffice",
    label: "Back-office",
    detail: "Console Fortexi",
    blurb: "Configuration, catalogue, supervision",
    group: "pilotage",
    monogram: "BO",
    accent: "#0B1220",
    url: "http://127.0.0.1:4213/",
    origins: ["http://127.0.0.1:4213", "http://localhost:4213"],
  },
  {
    id: "payment-front",
    label: "Console paiement",
    detail: "payment-2",
    blurb: "Identité, produits, règles, réseau",
    group: "pilotage",
    monogram: "P2",
    accent: "#2563EB",
    url: "http://127.0.0.1:4200/",
    origins: ["http://127.0.0.1:4200", "http://localhost:4200"],
  },
];

/** Empreintes à accepter. Vide : Chromium décide, comme un navigateur normal. */
export const CERTIFICATE_PINS: CertificatePin[] = [];

/** Identity via gateway — enrollment Device Binding du shell (surcharge : CORIS_IDENTITY_BASE). */
export const IDENTITY_BASE_URL =
  process.env.CORIS_IDENTITY_BASE?.trim() || "http://127.0.0.1:8070/api/v1/identity";

/**
 * Requêtes API interceptées pour remplacer X-Access-Channel: WEB par DESKTOP_SHELL.
 * Couvre /api/v1 et les concepteurs RapidFrame (/api/bpm, /api/dmn, /api/designer, /api/meta).
 */
export const API_URL_FILTERS = ["*://127.0.0.1:*/api/*", "*://localhost:*/api/*"];

export function appById(id: string): ShellApp | undefined {
  return APPS.find((app) => app.id === id);
}

export function allowedOrigins(app: ShellApp): string[] {
  return [...app.origins, ...KEYCLOAK_ORIGINS];
}

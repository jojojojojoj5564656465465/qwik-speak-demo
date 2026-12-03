/**
 * Audit heuristique des allergènes déclarés dans newmenu.ts.
 * Runner : bun test (API Jest-compatible, aucun plugin nécessaire).
 *
 * Deux niveaux de détection sur `nom + description` (texte normalisé) :
 *   - CERTAIN  : mot-clé quasi impossible à contester (beurre, saumon, chapelure…)
 *                → fait ÉCHOUER le test tant que la donnée n'est pas corrigée.
 *   - PROBABLE : dépend de la recette (gâteau, purée, sauce soja → gluten…)
 *                → simple rapport, vérification humaine.
 *
 * Trois rapports supplémentaires :
 *   - déclarations SANS indice textuel (ex. crème brûlée taguée gluten ?),
 *   - allergènes HORS MODÈLE (œufs, mollusques, céleri, lupin : absents de l'union),
 *   - boissons : allergènes détectés mais non modélisables (Boisson sans champ allergenes).
 *
 * ⚠️ Heuristique textuelle : ne remplace JAMAIS la validation humaine
 * (traces, contaminations croisées, ingrédients non mentionnés dans la description).
 */
import { describe, expect, it } from "bun:test";
import { type Allergie, AllergiesArray } from "../types/allergies";
import { type Item, menu } from "./newmenu";

// ─── Normalisation du texte ───────────────────────────────

function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Expressions trompeuses neutralisées AVANT détection.
 * Le remplacement préserve les autres preuves :
 * "beurre de cacahuète" → "cacahuete" (la preuve arachide survit).
 */
const NEUTRALISATIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/creme glacee/g, "glace"],
  [/glaces?\b[^,;]*\bsoja\b/g, "soja"], // "glace (aux cacahuètes et) soja"
  [/creme dessert (?:au|de|a la) (?:soja|coco|amandes?)\b/g, "vegetale"],
  [/creme vegetale\b/g, "vegetale"],
  [/creme (?:de|au) soja\b/g, "soja"],
  [/creme de coco\b/g, "coco"],
  [/creme de cassis\b/g, "cassis"], // liqueur, pas un laitage
  [/lait de coco\b/g, "coco"],
  [/lait d'amandes?\b/g, "amande"], // garde la preuve fruits à coque
  [/lait de soja\b/g, "soja"],
  [/lait d'avoine\b/g, "avoine"],
  [/lait de riz\b/g, "riz"],
  [/beurre de cacahuetes?\b/g, "cacahuete"],
  [/beurre d'arachides?\b/g, "arachide"],
  [/noix de muscade\b/g, "muscade"], // épice, PAS un fruit à coque
  [/noix de coco\b/g, "coco"],
  [/chocolat noir\b/g, "cacao"],
  [/pate de sesame\b/g, "sesame"], // tahini, sans farine
  [/pate d'amandes?\b/g, "amande"], // massepain, sans farine
];

function preparer(texte: string): string {
  let t = normaliser(texte);
  for (const [motif, remplacement] of NEUTRALISATIONS) {
    t = t.replace(motif, remplacement);
  }
  return t;
}

// ─── Règles de détection ──────────────────────────────────
// Record TOTAL : tout nouvel allergène du picklist force l'ajout de règles ici.

const INDICES_CERTAINS: Record<Allergie, readonly RegExp[]> = {
  gluten: [
    /\bpains?\b/,
    /\bbrioches?\b/,
    /\bchapelure\b/,
    /\bpanure\b/,
    /\bspaghetti\b/,
    /\blinguine\b/,
    /\btagliatelle\b/,
    /\bpenne\b/,
    /\bpates\b/,
    /pate a pizza/,
    /pate feuilletee/,
    /pate sablee/,
    /pate brisee/,
    /pate filo/,
    /pate en croute/,
    /\bblinis?\b/,
    /\bcroutons?\b/,
    /\btoasts?\b/,
    /\bfarine\b/,
    /\bble\b/,
    /\bseigle\b/,
    /\borge\b/,
    /\bepautre\b/,
    /\bpizzas?\b/,
    /\btartes?\b/,
    /\bquiches?\b/,
    /\bcrepes?\b/,
    /\bgaufres?\b/,
    /\btiramisu\b/, // biscuits à la cuillère = blé
    /\bbieres?\b/, // orge
  ],
  lactose: [
    /\blait\b/,
    /\bcremes?\b/,
    /\bbeurre\b/,
    /\bfromages?\b/,
    /\bparmesan\b/,
    /\bmozzarella\b/,
    /\bcheddar\b/,
    /\broquefort\b/,
    /\bchevre\b/,
    /\bmascarpone\b/,
    /\byaourts?\b/,
    /\bygourt\b/,
    /\bglaces?\b/,
    /\bchantilly\b/,
    /\bbechamel\b/,
    /\bricotta\b/,
    /\bfeta\b/,
    /\bemmental\b/,
    /\bcomte\b/,
    /\bgruyere\b/,
  ],
  arachide: [/\bcacahuetes?\b/, /\barachides?\b/, /\bsatay\b/],
  "fruits-a-coque": [
    /\bamandes?\b/,
    /\bnoisettes?\b/,
    /\bnoix\b/,
    /\bpistaches?\b/,
    /\bcajou\b/,
    /\bmacadamia\b/,
    /\bpralin/,
    /\bpecan\b/,
    /fruits a coque/,
  ],
  soja: [
    /\bsoja\b/,
    /\btofu\b/,
    /\bedamames?\b/,
    /\bmiso\b/,
    /\btamari\b/,
    /\bteriyaki\b/,
  ],
  poisson: [
    /\bpoissons?\b/,
    /\bsaumons?\b/,
    /\bthon\b/,
    /\bbar\b/,
    /\blottes?\b/,
    /\bcabillaud\b/,
    /\bmorue\b/,
    /\bhareng\b/,
    /\bsardines?\b/,
    /\banchois\b/,
    /\bmaquereaux?\b/,
    /\btruites?\b/,
    /\bdorades?\b/,
    /\bdaurades?\b/,
    /\bsole\b/,
    /\bmerlan\b/,
    /\bcolin\b/,
    /\bsandre\b/,
    /\brouget\b/,
    /\bespadon\b/,
    /\bfletan\b/,
    /\braie\b/,
    /\banguilles?\b/,
    /\bbrochet\b/,
    /\bperche\b/,
    /\btilapia\b/,
    /\bnuoc[\s-]?mam\b/,
    /\bfish sauce\b/,
    /\banchoiade\b/,
    /\btarama\b/,
  ],
  crustaces: [
    /\bcrevettes?\b/,
    /\bhomards?\b/,
    /\bcrabes?\b/,
    /\blangoustines?\b/,
    /\blangouste\b/,
    /\becrevisses?\b/,
    /\bgambas\b/,
    /\bbisque\b/,
  ],
  moutarde: [/\bmoutard/], // radical : moutarde, moutardée, moutardé…
  sesame: [/\bsesame\b/, /\btahini\b/, /\bhalvas?\b/, /\bgomasio\b/],
  sulfites: [
    /\bvins?\b/,
    /\bchampagne\b/,
    /\bprosecco\b/,
    /\bcidre\b/,
    /\bporto\b/,
    /\bxeres\b/,
    /\bsulfites?\b/,
  ],
};

const INDICES_PROBABLES: Partial<Record<Allergie, readonly RegExp[]>> = {
  gluten: [
    /\bgateaux?\b/,
    /\bbiscuits?\b/,
    /\bcookies?\b/,
    /\bmuffins?\b/,
    /\bbrownies?\b/,
    /\bfondants?\b/,
    /sauce soja/,
    /\bteriyaki\b/,
    /\bnems\b/,
  ],
  lactose: [
    /\bpurees?\b/,
    /\bcaramel\b/,
    /\bchocolat\b/,
    /\brisotto\b/,
    /\bgateaux?\b/,
    /\bcookies?\b/,
    /\bmuffins?\b/,
    /\bbrownies?\b/,
    /\bfondants?\b/,
    /pate sablee/,
    /pate brisee/,
    /pate filo/,
    /\bbrioches?\b/,
  ],
  moutarde: [/\bvinaigrettes?\b/, /sauce cocktail/],
  sulfites: [
    /abricots? secs?/,
    /fruits confits/,
    /\bsaucisson\b/,
    /\bcharcuterie\b/,
    /\bcoppa\b/,
    /\bchorizo\b/,
    /jambon cru/,
    /\bsaucisses?\b/,
    /vinaigre balsamique/,
    /\bbieres?\b/,
    /\bcremant\b/,
  ],
  crustaces: [/fruits de mer/],
  "fruits-a-coque": [/\bpesto\b/], // pignons
};

/** Allergènes réglementaires (INCO 1169/2011) ABSENTS de l'union Allergie. */
const HORS_MODELE: Record<
  string,
  { certains: readonly RegExp[]; probables: readonly RegExp[] }
> = {
  oeufs: {
    certains: [/\boeufs?\b/, /\bmeringues?\b/, /\bmayonnaise\b/, /\baioli\b/],
    probables: [
      /\bcarbonara\b/,
      /\btiramisu\b/,
      /creme anglaise/,
      /creme brulee/,
      /\bglaces?\b/,
      /\bbrioches?\b/,
      /\bcookies?\b/,
      /\bmuffins?\b/,
      /\bbrownies?\b/,
      /\bgateaux?\b/,
      /\bfondants?\b/,
      /\bgaufres?\b/,
      /\bcrepes?\b/,
      /riz cantonais/,
      /\bquiches?\b/,
      /sauce cocktail/,
      /creme d'amandes?/,
      /pate a choux/,
    ],
  },
  mollusques: {
    certains: [
      /\bmoules?\b/,
      /\bcalamars?\b/,
      /\bencornets?\b/,
      /\bpoulpe\b/,
      /\boctopus\b/,
      /\bhuitres?\b/,
      /saint-jacques/,
      /\bescargots?\b/,
    ],
    probables: [/fruits de mer/],
  },
  celeri: { certains: [/\bceleri\b/], probables: [] },
  lupin: { certains: [/\blupins?\b/], probables: [] },
};

/** Renvoie le premier motif qui matche (sa source sert d'indice dans le rapport). */
function premierIndice(
  texte: string,
  motifs: readonly RegExp[] | undefined,
): string | undefined {
  return motifs?.find((motif) => motif.test(texte))?.source;
}

// ─── Audit ────────────────────────────────────────────────

const PLATS: readonly Item[] = [
  ...(menu.entrees ?? []),
  ...(menu.plats ?? []),
  ...(menu.desserts ?? []),
];

type Constat = { id: string; plat: string; allergene: string; indice?: string };

function auditerPlat(item: Item) {
  const texte = preparer(`${item.nom} — ${item.description}`);
  const declares = new Set<string>(item.allergenes ?? []);
  const manquantsCertains: Constat[] = [];
  const manquantsProbables: Constat[] = [];
  const sansIndice: Constat[] = [];

  for (const allergene of AllergiesArray) {
    const certain = premierIndice(texte, INDICES_CERTAINS[allergene]);
    const probable = premierIndice(texte, INDICES_PROBABLES[allergene]);
    if (!declares.has(allergene)) {
      if (certain) {
        manquantsCertains.push({
          id: item.id,
          plat: item.nom,
          allergene,
          indice: certain,
        });
      } else if (probable) {
        manquantsProbables.push({
          id: item.id,
          plat: item.nom,
          allergene,
          indice: probable,
        });
      }
    } else if (!certain && !probable) {
      sansIndice.push({ id: item.id, plat: item.nom, allergene });
    }
  }

  const horsModele: Constat[] = [];
  for (const [nom, regles] of Object.entries(HORS_MODELE)) {
    const indice =
      premierIndice(texte, regles.certains) ??
      premierIndice(texte, regles.probables);
    if (indice)
      horsModele.push({ id: item.id, plat: item.nom, allergene: nom, indice });
  }

  return { manquantsCertains, manquantsProbables, sansIndice, horsModele };
}

const AUDIT = PLATS.map(auditerPlat);
const collecter = (cle: keyof ReturnType<typeof auditerPlat>): Constat[] =>
  AUDIT.flatMap((a) => a[cle]);

// ─── Tests ────────────────────────────────────────────────

describe("Audit allergènes — src/data/newmenu.ts", () => {
  it("intégrité : ids uniques dans tout le menu", () => {
    const ids = [...PLATS, ...(menu.boissons ?? [])].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("aucun allergène CERTAIN manquant dans les déclarations", () => {
    // bun:test (API Jest) n'accepte pas de message personnalisé dans expect() :
    // on formate le rapport DANS le tableau comparé → le diff de bun test
    // affiche directement chaque ligne fautive, lisible sans message custom.
    const lignes = collecter("manquantsCertains").map(
      (v) =>
        `id ${v.id} « ${v.plat} » → ajouter "${v.allergene}" (indice : ${v.indice})`,
    );
    expect(lignes).toEqual([]);
  });

  it("RAPPORT — indices probables non déclarés (vérification humaine)", () => {
    console.table(collecter("manquantsProbables"));
  });

  it("RAPPORT — allergènes déclarés sans indice textuel (déclaration suspecte ?)", () => {
    console.table(collecter("sansIndice"));
  });

  it("RAPPORT — allergènes hors modèle détectés (union Allergie à étendre ?)", () => {
    console.table(collecter("horsModele"));
  });

  it("RAPPORT — boissons : allergènes détectés mais non modélisés", () => {
    const lignes = (menu.boissons ?? []).flatMap((boisson) => {
      const texte = preparer(`${boisson.nom} — ${boisson.description}`);
      return AllergiesArray.filter(
        (a) =>
          premierIndice(texte, INDICES_CERTAINS[a]) ??
          premierIndice(texte, INDICES_PROBABLES[a]),
      ).map((a) => ({ id: boisson.id, boisson: boisson.nom, allergene: a }));
    });
    console.table(lignes);
  });
});

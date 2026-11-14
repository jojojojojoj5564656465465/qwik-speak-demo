import { OpenRouter } from "@openrouter/sdk";
import * as v from "valibot";

/**
 * Filtre de menu via OpenRouter (API Decisions) — LLM de décision.
 *
 * Principe : la demande du client est passée dans `state.demande_client`, et
 * chaque plat devient une question `choice` à 4 issues :
 *
 *   - correspond           : le plat correspond entièrement à la demande
 *   - ingredient_manquant  : bon type de plat, mais il manque un ingrédient/critère demandé
 *   - exclu                : contient un ingrédient/allergène/régime exclu, ou dépasse le budget
 *   - hors_sujet           : aucun rapport avec la demande (ex. une soupe pour « burger »)
 *
 * Le modèle renvoie une probabilité pour CHAQUE issue. On en déduit :
 *   - les plats retenus     : P(correspond) ≥ MATCH_MIN  ET  P(exclu) ≤ EXCLU_MAX
 *   - les plats « presque » : P(ingredient_manquant) ≥ PARTIAL_MIN (à afficher à part)
 *
 * À chaque run, un rapport est affiché dans le terminal avec les 4
 * pourcentages de chaque plat.
 *
 * Le menu ci-dessous (91 plats, avec prix) reprend exactement les mêmes IDs
 * que `src/data/newmenu.ts` : la route peut donc faire
 * `flatMenu.filter((item) => resultats.includes(item.id.toString()))`.
 */

const MODEL = "perplexity/pplx-decider-flash-v1.3:free";
const QUESTIONS_PER_CALL = 30; // nombre de plats évalués par appel (à ajuster selon les limites d'OpenRouter)

// ─── Règles de décision ───────────────────────────────────
const MATCH_MIN = 0.5; // P(correspond) minimale pour retenir un plat
const EXCLU_MAX = 0.2; // au-delà, le plat est écarté même s'il « correspond » (sécurité allergies)
const PARTIAL_MIN = 0.4; // P(ingredient_manquant) minimale pour la liste « presque »

// ─── Réglages du rapport terminal ─────────────────────────
const SHOW_SCORE_REPORT = true; // false = aucun rapport (ex. en production)
const GREY_ZONE = 0.15; // ± autour de MATCH_MIN : plats signalés ⚠️ (décision fragile)
const REPORT_TOP_N = 40; // nombre de plats affichés dans le tableau (91 = tous)

const PromptSchema = v.pipe(
  v.string("La requête doit être une chaîne de caractères"),
  v.trim(),
  v.minLength(1, "La requête ne peut pas être vide"),
  v.maxLength(500, "La requête est trop longue (500 caractères max)"),
);

export type Dish = {
  id: number;
  categorie: "entree" | "plat" | "dessert";
  nom: string;
  description: string;
  prix: number;
  allergenes: string[];
};

export const VERDICTS = [
  "correspond",
  "ingredient_manquant",
  "exclu",
  "hors_sujet",
] as const;

export type Verdict = (typeof VERDICTS)[number];
export type Probs = Record<Verdict, number>;

export type DishScore = {
  dish: Dish;
  /** Probabilité de chaque issue (somme ≈ 1) ; null si le modèle n'a pas renvoyé de réponse exploitable */
  probs: Probs | null;
};

/**
 * Raccourci pour écrire le menu sur une ligne par plat.
 * Le résultat est strictement le même objet `Dish` qu'avant.
 */
// biome-ignore lint/correctness/useQwikValidLexicalScope: <pas besoin>
const d = (
  id: number,
  categorie: Dish["categorie"],
  nom: string,
  description: string,
  prix: number,
  allergenes: string[] = [],
): Dish => ({ id, categorie, nom, description, prix, allergenes });

/**
 * Le menu, en données structurées : chaque plat devient une question `noul`.
 */

export const MENU: Dish[] = [
  // ── Entrées (ids 1 à 30) ─────────────────────────────────
  d(
    1,
    "entree",
    "Salade de crudités",
    "Carottes râpées, betteraves, vinaigrette maison",
    8.5,
  ),
  d(
    2,
    "entree",
    "Soupe de légumes du soleil",
    "Courgettes, poivrons, tomates, basilic frais",
    7.5,
  ),
  d(
    3,
    "entree",
    "Carpaccio de courgettes",
    "Courgettes crues en fines tranches, citron, huile d'olive",
    9,
  ),
  d(
    4,
    "entree",
    "Gaspacho andalou",
    "Soupe froide de tomates, concombres, poivrons",
    7,
  ),
  d(
    5,
    "entree",
    "Salade de quinoa aux herbes",
    "Quinoa, persil, menthe, citron vert",
    10,
  ),
  d(
    6,
    "entree",
    "Bruschetta tomates basilic",
    "Pain grillé à l'ail, tomates fraîches, basilic",
    9.5,
    ["gluten"],
  ),
  d(
    7,
    "entree",
    "Nems au porc",
    "Galettes de riz, porc haché, légumes croquants",
    8,
    ["gluten"],
  ),
  d(
    8,
    "entree",
    "Salade de chèvre chaud",
    "Salade verte, toast de chèvre, miel, noix",
    12.5,
    ["lactose"],
  ),
  d(
    9,
    "entree",
    "Velouté de potiron",
    "Soupe onctueuse aux graines de courge torréfiées",
    9,
    ["lactose"],
  ),
  d(
    10,
    "entree",
    "Tartare de saumon à la crème",
    "Saumon frais, crème fraîche, ciboulette",
    14,
    ["lactose"],
  ),
  d(
    11,
    "entree",
    "Salade thaï au poulet",
    "Poulet grillé, légumes croquants, sauce cacahuète",
    11,
    ["arachide"],
  ),
  d(
    12,
    "entree",
    "Bouchées de crevettes sauce arachide",
    "Crevettes croustillantes, sauce satay",
    12,
    ["arachide"],
  ),
  d(
    13,
    "entree",
    "Salade aux noix et roquefort",
    "Salade, noix, roquefort, vinaigrette au miel",
    11.5,
    ["fruits à coque"],
  ),
  d(
    14,
    "entree",
    "Tartine avocat et amandes",
    "Pain complet, avocat, effiloché d'amandes",
    10.5,
    ["fruits à coque"],
  ),
  d(
    15,
    "entree",
    "Edamams à la fleur de sel",
    "Fèves de soja vapeur, fleur de sel",
    7,
    ["soja"],
  ),
  d(
    16,
    "entree",
    "Rouleaux de printemps au tofu",
    "Galettes de riz, tofu, légumes, sauce soja",
    9,
    ["soja"],
  ),
  d(
    17,
    "entree",
    "Tartare de saumon",
    "Saumon frais, citron, aneth, câpres",
    14.5,
    ["poisson"],
  ),
  d(
    18,
    "entree",
    "Rillettes de thon",
    "Thon émietté, citron, huile d'olive",
    9,
    ["poisson"],
  ),
  d(
    19,
    "entree",
    "Cocktail de crevettes",
    "Crevettes roses, sauce cocktail, citron",
    13,
    ["crustacés"],
  ),
  d(
    20,
    "entree",
    "Soupe de crustacés",
    "Bisque de crevettes, crustacés variés, croûtons",
    14,
    ["crustacés"],
  ),
  d(
    21,
    "entree",
    "Salade de pommes de terre au jambon",
    "Pommes de terre, jambon, vinaigrette moutardée",
    10,
    ["moutarde"],
  ),
  d(
    22,
    "entree",
    "Blinis au saumon fumé",
    "Blinis, saumon fumé, crème moutardée",
    12,
    ["moutarde"],
  ),
  d(
    23,
    "entree",
    "Boulettes de viande au sésame",
    "Bœuf haché, graines de sésame, sauce sucrée",
    11,
    ["sésame"],
  ),
  d(
    24,
    "entree",
    "Salade de concombre au sésame",
    "Concombre, vinaigre de riz, graines de sésame",
    8,
    ["sésame"],
  ),
  d(
    25,
    "entree",
    "Assiette de charcuterie",
    "Jambon cru, saucisson, coppa",
    13.5,
    ["sulfites"],
  ),
  d(
    26,
    "entree",
    "Vinaigre balsamique vieilli",
    "Assortiment de pains et vinaigre balsamique",
    6,
    ["sulfites"],
  ),
  d(
    27,
    "entree",
    "Salade complète au saumon",
    "Saumon, avocat, noix, sauce moutarde",
    15,
    ["poisson", "fruits à coque", "moutarde"],
  ),
  d(
    28,
    "entree",
    "Wok de poulet aux cacahuètes",
    "Poulet, légumes, arachide, soja, sésame",
    13,
    ["arachide", "soja", "sésame"],
  ),
  d(
    29,
    "entree",
    "Pâté en croûte maison",
    "Porc, volaille, pistaches, œufs",
    11,
    ["gluten", "fruits à coque"],
  ),
  d(
    30,
    "entree",
    "Feuilleté aux fruits de mer",
    "Pâte feuilletée, crevettes, poisson, béchamel",
    16,
    ["gluten", "crustacés", "poisson", "lactose"],
  ),
  // ── Plats (ids 31 à 62) ──────────────────────────────────
  d(
    31,
    "plat",
    "Poulet rôti aux herbes",
    "Poulet fermier, herbes de Provence, jus au thym",
    18,
  ),
  d(
    32,
    "plat",
    "Steak frites",
    "Steak de bœuf, frites maison, salade verte",
    22,
  ),
  d(
    33,
    "plat",
    "Filet de bar en croûte de sel",
    "Filet de bar, gros sel, légumes grillés",
    28,
  ),
  d(
    34,
    "plat",
    "Riz sauté aux légumes",
    "Riz basmati, légumes variés, épices douces",
    15,
  ),
  d(
    35,
    "plat",
    "Gratin de courgettes au parmesan",
    "Courgettes, parmesan, chapelure",
    16,
  ),
  d(36, "plat", "Pâtes carbonara", "Spaghetti, lardons, crème, parmesan", 17, [
    "gluten",
  ]),
  d(
    37,
    "plat",
    "Burger maison",
    "Pain brioché, steak, cheddar, salade, tomate",
    19,
    ["gluten"],
  ),
  d(38, "plat", "Pizza margherita", "Sauce tomate, mozzarella, basilic", 15, [
    "gluten",
  ]),
  d(
    39,
    "plat",
    "Magret de canard",
    "Magret de canard, sauce aux figues, purée maison",
    24,
    ["lactose"],
  ),
  d(
    40,
    "plat",
    "Risotto aux champignons",
    "Risotto crémeux aux cèpes et parmesan",
    19.5,
    ["lactose"],
  ),
  d(
    41,
    "plat",
    "Gratin dauphinois",
    "Pommes de terre, crème, ail, noix de muscade",
    16,
    ["lactose"],
  ),
  d(
    42,
    "plat",
    "Poulet satay",
    "Brochettes de poulet, sauce cacahuète, riz",
    18,
    ["arachide"],
  ),
  d(
    43,
    "plat",
    "Curry thaï au bœuf",
    "Bœuf, lait de coco, arachide, légumes",
    20,
    ["arachide"],
  ),
  d(
    44,
    "plat",
    "Canard aux noix et miel",
    "Magret de canard, noix, miel, sauce aigre-douce",
    25,
    ["fruits à coque"],
  ),
  d(
    45,
    "plat",
    "Saumon en croûte de pistaches",
    "Filet de saumon, pistaches, épinards",
    27,
    ["fruits à coque"],
  ),
  d(
    46,
    "plat",
    "Tofu grillé sauce teriyaki",
    "Tofu ferme, sauce soja, riz, légumes",
    16,
    ["soja"],
  ),
  d(
    47,
    "plat",
    "Bœuf sauté au soja",
    "Bœuf, brocolis, carottes, sauce soja",
    21,
    ["soja"],
  ),
  d(
    48,
    "plat",
    "Filet de saumon grillé",
    "Saumon atlantique, beurre citronné, asperges",
    26,
    ["poisson"],
  ),
  d(
    49,
    "plat",
    "Lotte au beurre blanc",
    "Queue de lotte, beurre blanc, riz pilaf",
    29,
    ["poisson"],
  ),
  d(
    50,
    "plat",
    "Risotto aux fruits de mer",
    "Risotto, crevettes, moules, calamars",
    28,
    ["crustacés"],
  ),
  d(
    51,
    "plat",
    "Homard grillé",
    "Homard breton, beurre à l'ail, pommes sautées",
    45,
    ["crustacés"],
  ),
  d(
    52,
    "plat",
    "Porc à la moutarde",
    "Filet mignon, sauce moutarde à l'ancienne, purée",
    22,
    ["moutarde"],
  ),
  d(
    53,
    "plat",
    "Rôti de bœuf sauce moutarde",
    "Rôti de bœuf, sauce moutarde au poivre, légumes",
    24,
    ["moutarde"],
  ),
  d(
    54,
    "plat",
    "Poulet au sésame",
    "Poulet laqué, graines de sésame, riz cantonais",
    19,
    ["sésame"],
  ),
  d(
    55,
    "plat",
    "Buddha bowl au sésame",
    "Quinoa, légumes, tofu, graines de sésame",
    17,
    ["sésame"],
  ),
  d(
    56,
    "plat",
    "Côtes d'agneau grillées",
    "Côtes d'agneau, romarin, légumes grillés",
    26,
    ["sulfites"],
  ),
  d(
    57,
    "plat",
    "Cassoulet toulousain",
    "Haricots blancs, saucisse, confit de canard",
    22,
    ["sulfites"],
  ),
  d(
    58,
    "plat",
    "Poulet aux amandes et soja",
    "Poulet, amandes, sauce soja, riz",
    20,
    ["fruits à coque", "soja"],
  ),
  d(
    59,
    "plat",
    "Pâtes aux fruits de mer",
    "Linguine, crevettes, moules, sauce crème",
    27,
    ["gluten", "crustacés", "lactose"],
  ),
  d(
    60,
    "plat",
    "Canard laqué aux cacahuètes",
    "Magret de canard, sauce cacahuète, sésame",
    26,
    ["arachide", "sésame"],
  ),
  d(
    61,
    "plat",
    "Burger au saumon fumé",
    "Pain brioché, saumon fumé, fromage frais",
    21,
    ["gluten", "poisson", "lactose"],
  ),
  d(
    62,
    "plat",
    "Pizza aux fruits de mer",
    "Pâte à pizza, crevettes, calamars, mozzarella",
    22,
    ["gluten", "crustacés", "lactose"],
  ),
  // ── Desserts (ids 63 à 91) ───────────────────────────────
  d(63, "dessert", "Sorbet citron", "Sorbet rafraîchissant au citron frais", 6),
  d(
    64,
    "dessert",
    "Salade de fruits frais",
    "Fruits de saison coupés en dés",
    7,
  ),
  d(
    65,
    "dessert",
    "Mousse au chocolat noir",
    "Chocolat noir 70%, œufs, sucre",
    8,
  ),
  d(66, "dessert", "Pêche Melba", "Pêche, sorbet framboise, coulis", 9),
  d(67, "dessert", "Ananas rôti", "Ananas, vanille, sucre de canne", 7.5),
  d(
    68,
    "dessert",
    "Fondant au chocolat",
    "Cœur coulant au chocolat noir, glace vanille",
    8.5,
    ["gluten"],
  ),
  d(
    69,
    "dessert",
    "Tarte tatin",
    "Tarte aux pommes caramélisées, crème fraîche",
    7.5,
    ["gluten"],
  ),
  d(70, "dessert", "Crème brûlée", "Crème vanille, caramel croustillant", 7, [
    "gluten",
  ]),
  d(
    71,
    "dessert",
    "Île flottante",
    "Meringue pochée, crème anglaise, caramel",
    8,
    ["lactose"],
  ),
  d(
    72,
    "dessert",
    "Tiramisu classique",
    "Mascarpone, café, cacao, biscuits",
    9,
    ["lactose"],
  ),
  d(
    73,
    "dessert",
    "Panna cotta",
    "Crème vanille, coulis de fruits rouges",
    7.5,
    ["lactose"],
  ),
  d(
    74,
    "dessert",
    "Glace à la cacahuète",
    "Glace artisanale à la cacahuète grillée",
    6.5,
    ["arachide"],
  ),
  d(
    75,
    "dessert",
    "Brownie aux cacahuètes",
    "Brownie au chocolat, cacahuètes caramélisées",
    8,
    ["arachide"],
  ),
  d(
    76,
    "dessert",
    "Tarte aux noix de pécan",
    "Noix de pécan caramélisées, pâte sablée",
    8.5,
    ["fruits à coque"],
  ),
  d(77, "dessert", "Parfait aux amandes", "Amandes grillées, miel, yaourt", 7, [
    "fruits à coque",
  ]),
  d(
    78,
    "dessert",
    "Gâteau aux noisettes",
    "Gâteau moelleux aux noisettes torréfiées",
    7.5,
    ["fruits à coque"],
  ),
  d(
    79,
    "dessert",
    "Crème dessert au soja",
    "Crème végétale au soja, vanille",
    5.5,
    ["soja"],
  ),
  d(80, "dessert", "Mousse au tofu soyeux", "Tofu soyeux, chocolat, sucre", 7, [
    "soja",
  ]),
  d(
    81,
    "dessert",
    "Terrine de poisson en gelée",
    "Terrine de saumon, gelée d'aspic",
    10,
    ["poisson"],
  ),
  d(
    82,
    "dessert",
    "Biscuit aux crevettes",
    "Biscuit salé-sucré aux crevettes séchées",
    6,
    ["crustacés"],
  ),
  d(
    83,
    "dessert",
    "Pain d'épices à la moutarde",
    "Pain d'épices, moutarde douce, miel",
    6.5,
    ["moutarde"],
  ),
  d(84, "dessert", "Halva au sésame", "Pâte de sésame, miel, pistaches", 7, [
    "sésame",
  ]),
  d(
    85,
    "dessert",
    "Cookie au sésame",
    "Cookie croustillant, graines de sésame noir",
    5,
    ["sésame"],
  ),
  d(
    86,
    "dessert",
    "Abricots secs caramélisés",
    "Abricots secs, sucre, vanille",
    6,
    ["sulfites"],
  ),
  d(
    87,
    "dessert",
    "Gâteau aux fruits confits",
    "Fruits confits, rhum, pâte sablée",
    8,
    ["sulfites"],
  ),
  d(
    88,
    "dessert",
    "Tarte aux amandes et chocolat",
    "Pâte sablée, crème d'amandes, chocolat",
    9,
    ["gluten", "fruits à coque", "lactose"],
  ),
  d(
    89,
    "dessert",
    "Crème glacée aux cacahuètes et soja",
    "Glace soja, cacahuètes, caramel",
    7.5,
    ["arachide", "soja"],
  ),
  d(90, "dessert", "Baklava", "Pâte filo, noix, miel, beurre", 8.5, [
    "gluten",
    "fruits à coque",
    "lactose",
  ]),
  d(
    91,
    "dessert",
    "Muffin aux noix et chocolat",
    "Muffin, noix, pépites de chocolat",
    6.5,
    ["gluten", "fruits à coque", "lactose"],
  ),
];

// ─── Utilitaires ──────────────────────────────────────────

function isProviderError(error: unknown): error is Error & {
  status?: number;
  request_id?: string;
  code?: string;
  type?: string;
} {
  return error instanceof Error;
}

function serializeAiError(error: unknown) {
  if (!isProviderError(error)) {
    return { value: String(error) };
  }

  return {
    name: error.name,
    message: error.message,
    status: error.status,
    code: error.code,
    type: error.type,
    requestId: error.request_id,
    stack: error.stack,
  };
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function isVerdict(value: string): value is Verdict {
  return (VERDICTS as readonly string[]).includes(value);
}

// ─── Question `choice` ────────────────────────────────────

/**
 * Descriptions courtes des 4 issues (elles sont répétées dans chaque
 * question, donc on les garde concises pour ne pas gonfler la requête).
 */
const CHOICE_CRITERIA: Record<Verdict, string> = {
  correspond: "le plat correspond entièrement à la demande du client",
  ingredient_manquant:
    "bon type de plat ou très proche, mais il manque un ingrédient ou un critère demandé",
  exclu:
    "le plat contient un ingrédient, un allergène ou un régime exclu par le client, ou dépasse son budget",
  hors_sujet: "le plat n'a aucun rapport avec ce que le client cherche",
};

/**
 * Construit la question `choice` pour un plat donné.
 * La demande du client est dans `state.demande_client` ; la question ne porte
 * que sur le plat.
 */
function buildMatchQuestion(dish: Dish) {
  return {
    type: "choice" as const,
    instructions: [
      "Le client cherche un plat. Sa demande est dans `demande_client` (state).",
      `Plat : « ${dish.nom} » (${dish.categorie}, ${dish.prix} €) — ${dish.description}.` +
        (dish.allergenes.length > 0
          ? ` Allergènes déclarés : ${dish.allergenes.join(", ")}.`
          : ""),
      "Question : dans quelle situation est ce plat par rapport à la demande du client ?",
      "- Si le client nomme un type de plat (burger, pizza, pâtes, salade, soupe, dessert…), le plat doit être de ce type, sinon c'est hors_sujet : un « hamburger » correspond à un burger, une « pizza » à une pizza.",
      "- Si le client exclut un ingrédient, un allergène ou un régime (sans gluten, végétarien, sans arachide…), vérifie la description (la liste d'allergènes peut être incomplète) : s'il est présent, choisis exclu, même si le reste correspond.",
      "- Si le client donne un budget et que le prix le dépasse, choisis exclu.",
      "- Si le plat est du bon type mais qu'il lui manque un ingrédient demandé, choisis ingredient_manquant.",
      "- Si la demande ne mentionne aucune restriction, les allergènes et le régime ne sont PAS un critère.",
    ].join("\n"),
    criteria: CHOICE_CRITERIA,
  };
}

/**
 * Transforme une réponse `choice` en probabilités par issue.
 * Si le modèle ne renvoie pas `probabilities`, on se rabat sur `choice` + `confidence`.
 */
function toProbs(answer: {
  choice: string;
  confidence?: number | null;
  probabilities?: { [key: string]: number } | null;
}): Probs {
  const probs: Probs = {
    correspond: 0,
    ingredient_manquant: 0,
    exclu: 0,
    hors_sujet: 0,
  };

  let sum = 0;
  for (const key of VERDICTS) {
    const value = answer.probabilities?.[key];
    if (typeof value === "number") {
      probs[key] = value;
      sum += value;
    }
  }

  if (sum === 0 && isVerdict(answer.choice)) {
    probs[answer.choice] = answer.confidence ?? 1;
  }

  return probs;
}

// ─── Règles de sélection ──────────────────────────────────

function isMatch(probs: Probs | null): boolean {
  return (
    probs !== null && probs.correspond >= MATCH_MIN && probs.exclu <= EXCLU_MAX
  );
}

function isPartial(probs: Probs | null): boolean {
  return (
    probs !== null &&
    !isMatch(probs) &&
    probs.ingredient_manquant >= PARTIAL_MIN &&
    probs.exclu <= EXCLU_MAX
  );
}

/** Plats qui correspondent à la demande. */
export function selectMatches(scores: DishScore[]): Dish[] {
  return scores.filter(({ probs }) => isMatch(probs)).map(({ dish }) => dish);
}

/** Plats « presque » : bon type, mais il manque un ingrédient demandé. */
export function selectPartials(scores: DishScore[]): Dish[] {
  return scores.filter(({ probs }) => isPartial(probs)).map(({ dish }) => dish);
}

// ─── Rapport terminal ─────────────────────────────────────

function pct(value: number | undefined): string {
  return value === undefined ? "n/a" : `${Math.round(value * 100)} %`;
}

function verdictLabel(probs: Probs | null): string {
  if (probs === null) {
    return "💥 erreur";
  }
  if (probs.correspond >= MATCH_MIN && probs.exclu > EXCLU_MAX) {
    return "🚫 écarté (sécurité)";
  }
  if (isMatch(probs)) {
    return Math.abs(probs.correspond - MATCH_MIN) <= GREY_ZONE
      ? "⚠️  retenu (limite)"
      : "✅ retenu";
  }
  if (isPartial(probs)) {
    return "🟡 presque";
  }
  if (probs.exclu >= probs.hors_sujet && probs.exclu >= probs.correspond) {
    return "🚫 exclu";
  }
  return "❌ hors sujet";
}

function printScoreReport(
  request: string,
  scores: DishScore[],
  calls: number,
  durationMs: number,
) {
  const sorted = [...scores].sort(
    (a, b) =>
      (b.probs?.correspond ?? -1) - (a.probs?.correspond ?? -1) ||
      (b.probs?.ingredient_manquant ?? -1) -
        (a.probs?.ingredient_manquant ?? -1),
  );
  const shown = sorted.slice(0, REPORT_TOP_N);
  const hidden = sorted.length - shown.length;

  const matchCount = scores.filter(({ probs }) => isMatch(probs)).length;
  const partialCount = scores.filter(({ probs }) => isPartial(probs)).length;
  const greyCount = scores.filter(
    ({ probs }) =>
      probs !== null && Math.abs(probs.correspond - MATCH_MIN) <= GREY_ZONE,
  ).length;
  const failedCount = scores.filter(({ probs }) => probs === null).length;

  const line = "═".repeat(72);

  console.log(`\n${line}`);
  console.log(`🔎 Requête : « ${request} »`);
  console.log(
    `⚙️  Modèle : ${MODEL} | retenu si correspond ≥ ${pct(MATCH_MIN)} et exclu ≤ ${pct(EXCLU_MAX)} | ${calls} appel(s) | ${durationMs} ms`,
  );
  console.log(
    `📊 ${matchCount} retenu(s) | ${partialCount} presque | ${greyCount} en zone grise (±${Math.round(GREY_ZONE * 100)} pts) | ${failedCount} sans réponse | sur ${scores.length} plats`,
  );

  console.table(
    shown.map(({ dish, probs }) => ({
      id: dish.id,
      plat: dish.nom,
      "prix €": dish.prix,
      allergènes: dish.allergenes.join(", ") || "—",
      "✅ corresp.": pct(probs?.correspond),
      "🟡 manque": pct(probs?.ingredient_manquant),
      "🚫 exclu": pct(probs?.exclu),
      "❌ hors-sujet": pct(probs?.hors_sujet),
      verdict: verdictLabel(probs),
    })),
  );

  if (hidden > 0) {
    console.log(
      `… ${hidden} autre(s) plat(s) moins bien classé(s) masqué(s) (REPORT_TOP_N = ${REPORT_TOP_N})`,
    );
  }
  console.log(`${line}\n`);
}

// ─── Scoring (4 probabilités par plat) ────────────────────

/**
 * Interroge OpenRouter et renvoie, pour CHAQUE plat, la probabilité de
 * chaque issue (correspond / ingredient_manquant / exclu / hors_sujet).
 * Exporté pour pouvoir afficher les pourcentages dans l'interface si besoin.
 * `userRequest` doit déjà être validé (voir `filterMenuWithAI`).
 */
export async function scoreMenuWithAI(
  userRequest: string,
  apiKey: string,
): Promise<{ scores: DishScore[]; calls: number }> {
  const openrouter = new OpenRouter({ apiKey });
  const scores: DishScore[] = [];

  // Un appel par groupe de plats, exécutés en parallèle
  const groups = chunk(MENU, QUESTIONS_PER_CALL);

  await Promise.all(
    groups.map(async (dishes) => {
      // Clés construites ICI, en synchrone (string, jamais Promise<string>)
      const keyed: { key: string; dish: Dish }[] = dishes.map((dish) => ({
        key: `dish_${dish.id}`,
        dish,
      }));

      const questions = Object.fromEntries(
        keyed.map(({ key, dish }) => [key, buildMatchQuestion(dish)]),
      );

      const decision = await openrouter.alpha.decisions.create({
        decisionsRequest: {
          model: MODEL,
          state: { demande_client: userRequest },
          questions,
        },
      });

      const answers = decision.answers;

      for (const { key, dish } of keyed) {
        const answer = answers[key];

        if (answer?.type !== "choice") {
          console.warn({
            event: "openrouter_item_failure",
            dishId: dish.id,
            reason: "réponse absente, refusée ou de type inattendu",
            answer,
          });
          scores.push({ dish, probs: null });
          continue;
        }

        scores.push({ dish, probs: toProbs(answer) });
      }
    }),
  );

  scores.sort((a, b) => a.dish.id - b.dish.id);

  return { scores, calls: groups.length };
}

// ─── Fonction principale ──────────────────────────────────

/**
 * Appelle OpenRouter pour obtenir les IDs des plats correspondant à la requête utilisateur.
 *
 * @param prompt  requête du client (ex: "un plat végétarien sans gluten")
 * @param apiKey  clé OpenRouter, typiquement process.env.OPENROUTER_API_KEY
 * @returns liste d'IDs sous forme de chaînes, triée par ID ; [] si aucun plat ne correspond
 */
export async function filterMenuWithAI(
  prompt: string,
  apiKey: string,
): Promise<string[]> {
  try {
    // Dans le try pour que le bloc `instanceof v.ValiError` du catch s'exécute.
    const userRequest = v.parse(PromptSchema, prompt);

    const startedAt = Date.now();
    const { scores, calls } = await scoreMenuWithAI(userRequest, apiKey);
    const durationMs = Date.now() - startedAt;

    if (SHOW_SCORE_REPORT) {
      printScoreReport(userRequest, scores, calls, durationMs);
    }

    const matched = selectMatches(scores)
      .map(({ id }) => id)
      .sort((a, b) => a - b);
    const partials = selectPartials(scores)
      .map(({ id }) => id)
      .sort((a, b) => a - b);

    console.log({
      event: "openrouter_ai_success",
      durationMs,
      calls,
      answerLength: matched.length,
      result: matched,
      partials,
    });

    // Contrat inchangé : string[] (seulement les plats qui correspondent)
    return matched.map(String);
  } catch (error) {
    console.error({
      event: "openrouter_ai_failure",
      error: serializeAiError(error),
    });

    if (error instanceof v.ValiError) {
      console.dir(error.issues, { depth: null });

      for (const issue of error.issues) {
        console.log(issue.message);
        console.log(issue.path);
        console.log(issue.input);
      }
    }

    throw error;
  }
}
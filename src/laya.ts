import { OpenRouter } from "@openrouter/sdk";
import * as v from "valibot";
// Source de vérité UNIQUE : plus aucun plat n'est écrit dans ce fichier.
import { type Item, menu } from "~/data/newmenu";
import type { Allergie } from "~/types/allergies";

/**
 * Filtre de menu via OpenRouter (API Decisions) — LLM de décision.
 *
 * Le menu est DÉRIVÉ de `src/data/newmenu.ts` : ajouter/retirer un plat
 * là-bas le ajoute/retire automatiquement du scoring IA.
 *
 * Chaque plat devient une question `choice` à 7 issues MUTUELLEMENT
 * EXCLUSIVES, évaluées par ordre de priorité (voir buildMatchQuestion) :
 *
 *   1. allergene_present    : allergène exclu présent/probable → risque santé
 *   2. regime_incompatible  : contredit le régime demandé (végétarien, halal…)
 *   3. ingredient_exclu     : ingrédient refusé par préférence (hors allergène)
 *   4. budget_depasse       : prix > budget annoncé
 *   5. hors_sujet           : aucun rapport avec le type de plat recherché
 *   6. ingredient_manquant  : bon type, mais un ingrédient/critère manque
 *   7. correspond           : tous les critères explicites sont satisfaits
 *
 * Sélection :
 *   - retenu  : P(correspond) ≥ MATCH_MIN, P(allergene_present) ≤ ALLERGEN_MAX
 *               et Σ P(exclusions préférence/régime/budget) ≤ EXCLU_MAX
 *   - presque : P(ingredient_manquant) ≥ PARTIAL_MIN, mêmes garde-fous
 */

const MODEL = "perplexity/pplx-decider-flash-v1.3:free";
const QUESTIONS_PER_CALL = 30;

// ─── Règles de décision ───────────────────────────────────
const MATCH_MIN = 0.5; // P(correspond) minimale pour retenir un plat
const ALLERGEN_MAX = 0.05; // sécurité sanitaire : tolérance quasi nulle
const EXCLU_MAX = 0.2; // SOMME des exclusions "préférence" (ingrédient + régime + budget)
const PARTIAL_MIN = 0.4; // P(ingredient_manquant) minimale pour la liste « presque »

// ─── Réglages du rapport terminal ─────────────────────────
const SHOW_SCORE_REPORT = true; // false = aucun rapport (ex. en production)
const GREY_ZONE = 0.15; // ± autour de MATCH_MIN : plats signalés ⚠️ (décision fragile)
const REPORT_TOP_N = 40;

const PromptSchema = v.pipe(
  v.string("La requête doit être une chaîne de caractères"),
  v.trim(),
  v.minLength(1, "La requête ne peut pas être vide"),
  v.maxLength(500, "La requête est trop longue (500 caractères max)"),
);

// ─── Types ────────────────────────────────────────────────

export type Categorie = "entree" | "plat" | "dessert";

export type Dish = {
  /** Identifiant repris TEL QUEL de newmenu.ts (string, ex. "1"). */
  id: string;
  categorie: Categorie;
  nom: string;
  description: string;
  prix: number;
  allergenes: readonly Allergie[];
};

export const VERDICTS = [
  /** Tous les critères explicites de la demande sont satisfaits. */
  "correspond",
  /** Bon type de plat, mais un ingrédient/critère demandé est absent (sans danger). */
  "ingredient_manquant",
  /** Allergène exclu présent (déclaré OU probable d'après la description) — risque santé. */
  "allergene_present",
  /** Ingrédient exclu par préférence/goût (hors allergène). */
  "ingredient_exclu",
  /** Incompatible avec le régime demandé (végétarien, végan, pescétarien, halal, casher…). */
  "regime_incompatible",
  /** Le prix dépasse le budget annoncé par le client. */
  "budget_depasse",
  /** Aucun rapport avec le type de plat recherché. */
  "hors_sujet",
] as const;

export type Verdict = (typeof VERDICTS)[number];
export type Probs = Record<Verdict, number>;

export type DishScore = {
  dish: Dish;
  /** Probabilité de chaque issue (somme ≈ 1) ; null si réponse inexploitable. */
  probs: Probs | null;
};

// ─── Menu dérivé de la source de vérité ───────────────────

/**
 * Libellés lisibles par le modèle (les clés de newmenu.ts sont normalisées :
 * "fruits-a-coque", "crustaces"…). `Partial` + repli générique : ce fichier
 * compile même si le type `Allergie` contient d'autres membres (œufs, céleri…).
 * → Passe-moi `src/types/allergies.ts` et je transforme ce Partial en
 *   `Record<Allergie, string>` TOTAL (exhaustivité vérifiée à la compilation).
 */
// src/laya.ts — remplace le bloc ALLERGEN_LABELS + allergeneLabel
const ALLERGEN_LABELS: Record<Allergie, string> = {
  gluten: "gluten (blé, seigle, orge)",
  lactose: "lactose / produits laitiers",
  arachide: "arachide (cacahuète)",
  "fruits-a-coque": "fruits à coque (noix, amandes, noisettes, pistaches)",
  soja: "soja",
  poisson: "poisson",
  crustaces: "crustacés (crevettes, homard, crabe)",
  moutarde: "moutarde",
  sesame: "sésame",
  sulfites: "sulfites",
};

function allergeneLabel(allergene: Allergie): string {
  return ALLERGEN_LABELS[allergene];
}

/** Adaptateur Item (newmenu) → Dish (IA). Aucune donnée n'est ressaisie. */
function toDishes(
  items: readonly Item[] | undefined,
  categorie: Categorie,
): Dish[] {
  return (items ?? []).map((item) => ({
    id: item.id,
    categorie,
    nom: item.nom,
    description: item.description,
    prix: item.prix,
    allergenes: item.allergenes ?? [],
  }));
}

/**
 * Boissons exclues volontairement (même contrat que la route) : leur modèle
 * ne porte pas d'allergènes. À revisiter : vin = sulfites, cappuccino = lactose,
 * bière = gluten → ne pas les rendre filtrables tant que ce n'est pas modélisé.
 */
export const MENU: readonly Dish[] = [
  ...toDishes(menu.entrees, "entree"),
  ...toDishes(menu.plats, "plat"),
  ...toDishes(menu.desserts, "dessert"),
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

function chunk<T>(items: readonly T[], size: number): T[][] {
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

/** Descriptions courtes (répétées dans chaque question → concises). */
const CHOICE_CRITERIA: Record<Verdict, string> = {
  correspond:
    "tous les critères demandés sont satisfaits (type, ingrédients, restrictions, budget)",
  ingredient_manquant:
    "bon type de plat, mais un ingrédient ou critère demandé est absent",
  allergene_present:
    "un allergène exclu par le client est présent ou probable (risque santé)",
  ingredient_exclu:
    "un ingrédient exclu par préférence (non allergène) est présent",
  regime_incompatible:
    "le plat contredit le régime demandé (végétarien, végan, sans porc, halal…)",
  budget_depasse: "le prix du plat dépasse le budget annoncé par le client",
  hors_sujet: "le plat n'a aucun rapport avec ce que le client cherche",
};

/**
 * Construit la question `choice` pour un plat. La demande est dans
 * `state.demande_client` ; l'ordre de priorité rend les issues exclusives.
 */
function buildMatchQuestion(dish: Dish) {
  const allergenes = dish.allergenes.map(allergeneLabel);
  return {
    type: "choice" as const,
    instructions: [
      "Tu es le serveur d'un restaurant. La demande du client est dans `demande_client` (state).",
      `Plat : « ${dish.nom} » (${dish.categorie}, ${dish.prix} €) — ${dish.description}.` +
        (allergenes.length > 0
          ? ` Allergènes déclarés : ${allergenes.join(", ")}.`
          : " Aucun allergène déclaré."),
      "Question : dans quelle situation est ce plat par rapport à la demande ?",
      "Choisis UNE seule issue, en appliquant cet ordre de priorité (la première qui s'applique gagne) :",
      "1. allergene_present : le client exclut un allergène et il est déclaré OU probable d'après la description (pain/pâte/chapelure → gluten ; crème/beurre/fromage/lait → lactose ; sauce soja → soja ; satay → arachide ; pesto → fruits à coque). La liste déclarée peut être incomplète : en cas de doute raisonnable, choisis cette issue par précaution.",
      "2. regime_incompatible : le plat contredit le régime demandé (viande ou poisson pour un végétarien, produit animal pour un végan, porc pour halal/casher…).",
      "3. ingredient_exclu : un ingrédient explicitement refusé par le client (hors allergène) est présent.",
      "4. budget_depasse : le prix dépasse le budget annoncé.",
      "5. hors_sujet : le type de plat ne correspond pas (une soupe pour « burger », un dessert pour « plat principal »). Synonymes : hamburger = burger.",
      "6. ingredient_manquant : bon type de plat, mais il manque un ingrédient ou critère demandé (ex. « pizza aux champignons » sans champignons).",
      "7. correspond : tous les critères explicites sont satisfaits.",
      "Règles : si la demande ne mentionne aucune restriction, allergènes et régime ne sont PAS des critères. Un ingrédient demandé absent n'est jamais une exclusion : c'est ingredient_manquant. N'invente pas de critères non demandés.",
    ].join("\n"),
    criteria: CHOICE_CRITERIA,
  };
}

/**
 * Réponse `choice` → probabilités par issue.
 * - Initialisation GÉNÉRIQUE : suit automatiquement VERDICTS.
 * - Valeurs invalides (NaN, négatives) ignorées.
 * - Normalisation : les seuils supposent une distribution qui somme à 1.
 * - Repli `choice` + `confidence` (borné à [0, 1]) si pas de probabilités.
 */
function toProbs(answer: {
  choice: string;
  confidence?: number | null;
  probabilities?: { [key: string]: number } | null;
}): Probs {
  const probs = Object.fromEntries(
    VERDICTS.map((verdict) => [verdict, 0]),
  ) as Probs;

  let sum = 0;
  for (const verdict of VERDICTS) {
    const value = answer.probabilities?.[verdict];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      probs[verdict] = value;
      sum += value;
    }
  }

  if (sum > 0) {
    for (const verdict of VERDICTS) probs[verdict] /= sum;
  } else if (isVerdict(answer.choice)) {
    probs[answer.choice] = Math.min(1, Math.max(0, answer.confidence ?? 1));
  }

  return probs;
}

// ─── Règles de sélection ──────────────────────────────────

/** Exclusions "préférence" : cumulées, elles partagent le seuil EXCLU_MAX. */
const EXCLUSIONS_PREFERENCE = [
  "ingredient_exclu",
  "regime_incompatible",
  "budget_depasse",
] as const satisfies readonly Verdict[];

function poidsExclusionsPreference(probs: Probs): number {
  return EXCLUSIONS_PREFERENCE.reduce(
    (total, verdict) => total + probs[verdict],
    0,
  );
}

/** Garde-fous : l'allergène a son propre seuil, beaucoup plus strict. */
function isSafe(probs: Probs): boolean {
  return (
    probs.allergene_present <= ALLERGEN_MAX &&
    poidsExclusionsPreference(probs) <= EXCLU_MAX
  );
}

function isMatch(probs: Probs | null): boolean {
  return probs !== null && probs.correspond >= MATCH_MIN && isSafe(probs);
}

function isPartial(probs: Probs | null): boolean {
  return (
    probs !== null &&
    !isMatch(probs) &&
    probs.ingredient_manquant >= PARTIAL_MIN &&
    isSafe(probs)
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
  if (probs === null) return "💥 erreur";
  if (probs.allergene_present > ALLERGEN_MAX) return "🚫 écarté (allergène)";
  if (
    probs.correspond >= MATCH_MIN &&
    poidsExclusionsPreference(probs) > EXCLU_MAX
  ) {
    return "🚫 écarté (préf./régime/budget)";
  }
  if (isMatch(probs)) {
    return Math.abs(probs.correspond - MATCH_MIN) <= GREY_ZONE
      ? "⚠️  retenu (limite)"
      : "✅ retenu";
  }
  if (isPartial(probs)) return "🟡 presque";

  // Issue dominante, pour un diagnostic lisible.
  const dominant = VERDICTS.reduce<Verdict>(
    (best, verdict) => (probs[verdict] > probs[best] ? verdict : best),
    "correspond",
  );
  switch (dominant) {
    case "allergene_present":
      return "🚫 allergène";
    case "ingredient_exclu":
      return "🚫 ingrédient exclu";
    case "regime_incompatible":
      return "🚫 régime incompatible";
    case "budget_depasse":
      return "🚫 budget dépassé";
    case "ingredient_manquant":
      return "🟠 manque (sous seuil)";
    default:
      return "❌ hors sujet";
  }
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
    `⚙️  Modèle : ${MODEL} | retenu si corresp. ≥ ${pct(MATCH_MIN)}, allergène ≤ ${pct(ALLERGEN_MAX)}, préf./régime/budget ≤ ${pct(EXCLU_MAX)} | ${calls} appel(s) | ${durationMs} ms`,
  );
  console.log(
    `📊 ${matchCount} retenu(s) | ${partialCount} presque | ${greyCount} en zone grise (±${Math.round(GREY_ZONE * 100)} pts) | ${failedCount} sans réponse | sur ${scores.length} plats`,
  );

  console.table(
    shown.map(({ dish, probs }) => ({
      id: dish.id,
      plat: dish.nom,
      "prix €": dish.prix,
      allergènes: dish.allergenes.map(allergeneLabel).join(", ") || "—",
      "✅ corresp.": pct(probs?.correspond),
      "🟡 manque": pct(probs?.ingredient_manquant),
      "☠️ allerg.": pct(probs?.allergene_present),
      "🚫 préf.*": pct(probs ? poidsExclusionsPreference(probs) : undefined),
      "❌ hors-sujet": pct(probs?.hors_sujet),
      verdict: verdictLabel(probs),
    })),
  );
  console.log(
    "* préf. = ingrédient exclu + régime incompatible + budget (somme)",
  );

  if (hidden > 0) {
    console.log(
      `… ${hidden} autre(s) plat(s) moins bien classé(s) masqué(s) (REPORT_TOP_N = ${REPORT_TOP_N})`,
    );
  }
  console.log(`${line}\n`);
}

// ─── Scoring ──────────────────────────────────────────────

/**
 * Interroge OpenRouter et renvoie, pour CHAQUE plat, la probabilité de
 * chaque issue. `userRequest` doit déjà être validé (voir filterMenuWithAI).
 */
export async function scoreMenuWithAI(
  userRequest: string,
  apiKey: string,
): Promise<{ scores: DishScore[]; calls: number }> {
  const openrouter = new OpenRouter({ apiKey });
  const scores: DishScore[] = [];

  const groups = chunk(MENU, QUESTIONS_PER_CALL);

  await Promise.all(
    groups.map(async (dishes) => {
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

  // Les ids sont des strings numériques ("1"…"91") : tri numérique.
  scores.sort((a, b) => Number(a.dish.id) - Number(b.dish.id));

  return { scores, calls: groups.length };
}

// ─── Fonction principale ──────────────────────────────────

/**
 * Renvoie les IDs des plats correspondant à la requête utilisateur.
 *
 * @param prompt  requête du client (ex: "un plat végétarien sans gluten à moins de 20 €")
 * @param apiKey  clé OpenRouter (env serveur, jamais exposée au client)
 * @returns liste d'IDs (string[], tri numérique) ; [] si aucun plat ne correspond.
 *          Contrat INCHANGÉ : la route continue de faire
 *          `flatMenu.filter((item) => reponse.includes(item.id))`.
 */
export async function filterMenuWithAI(
  prompt: string,
  apiKey: string,
): Promise<string[]> {
  try {
    const userRequest = v.parse(PromptSchema, prompt);

    const startedAt = Date.now();
    const { scores, calls } = await scoreMenuWithAI(userRequest, apiKey);
    const durationMs = Date.now() - startedAt;

    if (SHOW_SCORE_REPORT) {
      printScoreReport(userRequest, scores, calls, durationMs);
    }

    const byId = (a: string, b: string) => Number(a) - Number(b);
    const matched = selectMatches(scores)
      .map(({ id }) => id)
      .sort(byId);
    const partials = selectPartials(scores)
      .map(({ id }) => id)
      .sort(byId);

    console.log({
      event: "openrouter_ai_success",
      durationMs,
      calls,
      answerLength: matched.length,
      result: matched,
      partials,
    });

    return matched; // déjà des string : plus de .map(String)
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

# BASE DE CONNAISSANCES PROJET

**Généré :** 2026-08-02
**Commit :** f7d839c
**Branche :** main

## MODÈLE DE DÉCISION

Ce projet utilise un modèle de décision pour guider les choix d'architecture, d'implémentation et de déploiement. Toute modification majeure doit s'appuyer sur ce modèle : évaluer l'impact sur l'i18n, le SSR, l'allergen filtering, la recherche sémantique NVIDIA et le déploiement Cloudflare Pages avant d'agir.

## APERÇU

Application de menu de restaurant SSR Qwik City avec **i18n (fr-FR/en-US/es-CO)**, **filtrage des allergènes** et **recherche sémantique IA NVIDIA**. Déployée sur Cloudflare Pages.

## STRUCTURE

```
speek/
├── src/
│   ├── entry.ssr.tsx       # Entrée SSR + base de chunk scoped par locale
│   ├── root.tsx            # Racine : init qwik-speak + AllergiesContext
│   ├── speak-config.ts     # Config i18n (locales, assets)
│   ├── speak-functions.ts  # Chargeur de traductions (server$ + import.meta.glob)
│   ├── global.css          # Import Tailwind v4 uniquement
│   ├── routes/             # Routage fichier ([lang] préfixe)
│   │   ├── plugin.ts       # Middleware résolution locale (request handler)
│   │   └── [lang]/         # Segment de route dynamique locale
│   │       ├── layout.tsx  # Nav + CheckBox wrapper (partagé entre pages)
│   │       ├── index.tsx   # Recherche menu + filtrage IA (page principale)
│   │       └── about/      # Page à propos statique
│   ├── components/         # UI réutilisable (voir src/components/AGENTS.md)
│   ├── contexts/           # État global (voir src/contexts/)
│   ├── data/               # Données menu + JSON statique (voir src/data/)
│   ├── types/              # Types TypeScript partagés (voir src/types/)
│   └── scripts/            # Intégration IA (voir src/scripts/)
├── public/i18n/<lang>/     # Traductions: app, home, about, menu, allergies, checkbox, search, lang, runtime
├── adapters/cloudflare-pages/vite.config.ts  # Config build adaptateur Cloudflare
├── vite.config.ts          # Config Vite de base (qwikCity, qwikSpeakInline, Tailwind)
├── tsconfig.json           # Alias ~/* → ./src/*, plugin modules CSS
└── package.json            # workspace bun, déploiement wrangler
```

## OÙ CHERCHER

| Tâche              | Emplacement                                       | Notes                                                 |
| ------------------ | ------------------------------------------------- | ----------------------------------------------------- |
| Ajouter une locale | `src/speak-config.ts` + `public/i18n/<lang>/`     | Doit être ajouté aux deux sinon l'i18n casse          |
| Modifier SSR/chunks| `src/entry.ssr.tsx`                               | Mettre à jour `extractBase()` si le chemin chunk change|
| Middleware route   | `src/routes/plugin.ts`                            | Résolution locale avant rendu de composant            |
| Réglage recherche IA| `src/scripts/openIa.ts`                          | Prompt système + config modèle (poolside/laguna-xs-2.1)|
| Config déploiement | `adapters/cloudflare-pages/vite.config.ts`        | Étend la config Vite base avec adaptateur Cloudflare  |
| Extraire clés i18n | `bun qwik-speak-extract`                          | Écrit dans `public/i18n/<lang>/`                      |

## CONVENTIONS

- **Clés i18n** : `t("namespace.key@@fallback")` — le fallback après `@@` utilisé si la clé manque.
- **Alias chemin** : `~/*` mappe vers `./src/*` (tsconfig `paths`). Toujours utiliser `~` pas des chemins relatifs.
- **Scopage locale** : Les builds prod isolent les chunks par locale à `/build/<lang>/`. Dev utilise `/build/`.
- **Réactivité Qwik** : `useSignal` pour état local, `useStore` pour objets complexes, `useContextProvider` pour partage cross-composant.
- **server$** : Enveloppe le code serveur uniquement (appels API, variables d'env). Jamais importé dans les bundles client.
- **Devise** : `useFormatNumber()` de qwik-speak gère le formatage devise conscient de la locale. Ne PAS coder en dur les symboles de devise.
- **CSS** : Utiliser CSS Modules (`.module.css`) avec import `styles`. Classes utilitaires Tailwind aussi disponibles globalement.

## ANTI-PATTERNS (CE PROJET)

- **NE PAS** supprimer `<html lang="...">` de `entry.ssr.tsx` — requis pour i18n + a11y + SEO.
- **NE PAS** appeler `console.log` en code production — Vite le retire au build ; utiliser la journalisation serveur à la place.
- **NE PAS** modifier `entry.ssr.tsx` sans vérifier l'alignement avec la config base `vite.config.ts`.
- **NE PAS** ajouter des locales à `public/i18n/` sans les ajouter aussi au tableau `supportedLocales` de `src/speak-config.ts`.
- **NE PAS** utiliser l'état client pour les filtres allergènes — doit utiliser `AllergiesContext` depuis la racine.
- **NE PAS** supprimer `export default` des composants — Qwik l'exige pour la découverte des routes/composants.

## STYLES UNIQUES

- **Resumability** : État sérialisé dans le HTML, pas de surcoût d'hydratation. Les composants se chargent paresseusement à l'interaction.
- **Pattern recherche IA** : `useResource$` suit le signal `lastQuery` → déclenche `serverIa()` (enveloppé dans `server$`) → combine avec le filtre allergène (logique ET).
- **Builds scoped locale** : Chaque locale reçoit des bundles JS isolés (`/build/fr-FR/`, `/build/en-US/`, `/build/es-CO/`) — assets de traduction inclus par bundle.
- **Filtre allergène** : Logique ET — les plats doivent contenir TOUS les allergènes sélectionnés pour passer le filtre (contrairement à la sémantique "exclure" typique).

## COMMANDES

```bash
bun dev                    # Serveur dev SSR (Vite, mode=ssr)
bun build                  # Build client + serveur (chunks scoped locale)
bun preview                # Prévisualisation build prod localement
bun serve                  # Serveur dev Cloudflare Pages (wrangler)
bun qwik-speak-extract     # Extraction clés i18n → public/i18n/<lang>/
bun lint                   # ESLint sur src/**/*.ts*
bun fmt                    # Formatage Prettier de tous les fichiers
```

## NOTES

- **Variables d'env requises** : `NVIDIA_API_KEY` (ou URL base custom via `NVIDIA_BASE_URL`) pour la recherche IA.
- **Aucun test configuré** : Le projet n'a aucune infrastructure de test. Ajouter vitest si nécessaire.
- **CI/CD** : Aucun — déploiement via intégration Git Cloudflare Pages manuellement.
- **Source données menu** : `src/data/newmenu.ts` (monolithe 1038 lignes — source de vérité unique pour 91 plats).
- **Bug connu** : `FoodItem/index.tsx` ligne 55 hardcode `"es-CO"` comme locale pour le formatage prix — devrait respecter la locale active.

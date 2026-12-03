/**
 * Liste de référence des allergènes, déclarée comme source de vérité unique.
 * `Allergie` est dérivé de ce tableau : si on ajoute/retire un allergène ici,
 * le type suit automatiquement (plus besoin de maintenir deux listes en synchro).
 *
 */
import type { Allergie } from "~/types/allergies";

// `readonly` empêche toute mutation accidentelle des objets et tableaux
// (ex: `item.prix = 0` ou `items.push(...)` deviennent des erreurs de compilation).
export interface Item {
  readonly id: string;
  readonly nom: string;
  readonly description: string;
  readonly prix: number;
  readonly allergenes?: readonly Allergie[];
  readonly src?: string;
}

export type Boisson = Omit<Item, "allergenes" | "src">;

export interface Menu {
  readonly entrees?: readonly Item[];
  readonly plats?: readonly Item[];
  readonly desserts?: readonly Item[];
  readonly boissons?: readonly Boisson[];
}

// `satisfies` (au lieu de `: Menu`) valide la structure contre le type Menu
// TOUT en conservant les types littéraux précis (ex: id: "1" plutôt que number).
// Avantage concret : si tu fais `menu.entrees![0].id`, TS sait que c'est `"1"`,
// et toute faute de frappe sur un allergène ("glutten") est détectée à la compilation.
export const menu = {
  entrees: [
    // --- Sans aucun allergène ---
    {
      id: "1",
      nom: "Salade de crudités",
      description: "Carottes râpées, betteraves, vinaigrette maison",
      prix: 8.5,
      src: "/pasta.jpg",
    },
    {
      id: "2",
      nom: "Soupe de légumes du soleil",
      description: "Courgettes, poivrons, tomates, basilic frais",
      prix: 7.5,
      src: "/soupe-legumes-soleil.jpg",
    },
    {
      id: "3",
      nom: "Carpaccio de courgettes",
      description: "Courgettes crues en fines tranches, citron, huile d'olive",
      prix: 9.0,
      src: "/carpaccio-courgettes.jpg",
    },
    {
      id: "4",
      nom: "Gaspacho andalou",
      description: "Soupe froide de tomates, concombres, poivrons",
      prix: 7.0,
      src: "/gaspacho.jpg",
    },
    {
      id: "5",
      nom: "Salade de quinoa aux herbes",
      description: "Quinoa, persil, menthe, citron vert",
      prix: 10.0,
      src: "/salade-quinoa.jpg",
    },

    // --- Avec gluten ---
    {
      id: "6",
      nom: "Bruschetta tomates basilic",
      description: "Pain grillé à l'ail, tomates fraîches, basilic",
      prix: 9.5,
      allergenes: ["gluten"],
      src: "/bruschetta.jpg",
    },
    {
      id: "7",
      nom: "Nems au porc",
      description: "Galettes de riz, porc haché, légumes croquants",
      prix: 8.0,
      allergenes: ["gluten"],
      src: "/nems-porc.jpg",
    },

    // --- Avec gluten et lactose ---
    {
      id: "8",
      nom: "Salade de chèvre chaud",
      description: "Salade verte, toast de chèvre, miel, noix",
      prix: 12.5,
      allergenes: ["lactose", "gluten", "fruits-a-coque"],
      src: "/salade-chevre.jpg",
    },

    {
      id: "9",
      nom: "Velouté de potiron",
      description: "Soupe onctueuse aux graines de courge torréfiées",
      prix: 9.0,
      allergenes: ["lactose"],
      src: "/veloute-potiron.jpg",
    },
    {
      id: "10",
      nom: "Tartare de saumon à la crème",
      description: "Saumon frais, crème fraîche, ciboulette",
      prix: 14.0,
      allergenes: ["lactose", "poisson"],
      src: "/tartare-saumon.jpg",
    },

    // --- Avec arachide ---
    {
      id: "11",
      nom: "Salade thaï au poulet",
      description: "Poulet grillé, légumes croquants, sauce cacahuète",
      prix: 11.0,
      allergenes: ["arachide"],
      src: "/salade-thai.jpg",
    },
    {
      id: "12",
      nom: "Bouchées de crevettes sauce arachide",
      description: "Crevettes croustillantes, sauce satay",
      prix: 12.0,
      allergenes: ["arachide", "crustaces"],
      src: "/bouchees-crevettes.jpg",
    },

    // --- Avec fruits à coque ---
    {
      id: "13",
      nom: "Salade aux noix et roquefort",
      description: "Salade, noix, roquefort, vinaigrette au miel",
      prix: 11.5,
      allergenes: ["fruits-a-coque", "lactose"],
      src: "/salade-noix-roquefort.jpg",
    },

    {
      id: "14",
      nom: "Tartine avocat et amandes",
      description: "Pain complet, avocat, effiloché d'amandes",
      prix: 10.5,
      allergenes: ["fruits-a-coque", "gluten"],
      src: "/tartine-avocat-amandes.jpg",
    },

    // --- Avec soja ---
    {
      id: "15",
      nom: "Edamams à la fleur de sel",
      description: "Fèves de soja vapeur, fleur de sel",
      prix: 7.0,
      allergenes: ["soja"],
      src: "/edamams.jpg",
    },
    {
      id: "16",
      nom: "Rouleaux de printemps au tofu",
      description: "Galettes de riz, tofu, légumes, sauce soja",
      prix: 9.0,
      allergenes: ["soja"],
      src: "/rouleaux-printemps-tofu.jpg",
    },

    // --- Avec poisson ---
    {
      id: "17",
      nom: "Tartare de saumon",
      description: "Saumon frais, citron, aneth, câpres",
      prix: 14.5,
      allergenes: ["poisson"],
      src: "/tartare-saumon-pur.jpg",
    },
    {
      id: "18",
      nom: "Rillettes de thon",
      description: "Thon émietté, citron, huile d'olive",
      prix: 9.0,
      allergenes: ["poisson"],
      src: "/rillettes-thon.jpg",
    },

    // --- Avec crustacés ---
    {
      id: "19",
      nom: "Cocktail de crevettes",
      description: "Crevettes roses, sauce cocktail, citron",
      prix: 13.0,
      allergenes: ["crustaces"],
      src: "/cocktail-crevettes.jpg",
    },
    {
      id: "20",
      nom: "Soupe de crustacés",
      description: "Bisque de crevettes, crustacés variés, croûtons",
      prix: 14.0,
      allergenes: ["crustaces", "gluten"],
      src: "/soupe-crustaces.jpg",
    },

    // --- Avec moutarde ---
    {
      id: "21",
      nom: "Salade de pommes de terre au jambon",
      description: "Pommes de terre, jambon, vinaigrette moutardée",
      prix: 10.0,
      allergenes: ["moutarde"],
      src: "/salade-pdt-jambon.jpg",
    },
    {
      id: "22",
      nom: "Blinis au saumon fumé",
      description: "Blinis, saumon fumé, crème moutardée",
      prix: 12.0,
      allergenes: ["moutarde", "gluten", "lactose", "poisson"],
      src: "/blinis-saumon.jpg",
    },

    // --- Avec sésame ---
    {
      id: "23",
      nom: "Boulettes de viande au sésame",
      description: "Bœuf haché, graines de sésame, sauce sucrée",
      prix: 11.0,
      allergenes: ["sesame"],
      src: "/boulettes-viande-sesame.jpg",
    },
    {
      id: "24",
      nom: "Salade de concombre au sésame",
      description: "Concombre, vinaigre de riz, graines de sésame",
      prix: 8.0,
      allergenes: ["sesame"],
      src: "/salade-concombre-sesame.jpg",
    },

    // --- Avec sulfites ---
    {
      id: "25",
      nom: "Assiette de charcuterie",
      description: "Jambon cru, saucisson, coppa",
      prix: 13.5,
      allergenes: ["sulfites"],
      src: "/assiette-charcuterie.jpg",
    },
    {
      id: "26",
      nom: "Vinaigre balsamique vieilli",
      description: "Assortiment de pains et vinaigre balsamique",
      prix: 6.0,
      allergenes: ["sulfites", "gluten"],
      src: "/vinaigre-balsamique.jpg",
    },

    // --- Combinaisons d'allergènes ---
    {
      id: "27",
      nom: "Salade complète au saumon",
      description: "Saumon, avocat, noix, sauce moutarde",
      prix: 15.0,
      allergenes: ["poisson", "fruits-a-coque", "moutarde"],
      src: "/salade-complete-saumon.jpg",
    },
    {
      id: "28",
      nom: "Wok de poulet aux cacahuètes",
      description: "Poulet, légumes, arachide, soja, sésame",
      prix: 13.0,
      allergenes: ["arachide", "soja", "sesame"],
      src: "/wok-poulet-cacahuetes.jpg",
    },
    {
      id: "29",
      nom: "Pâté en croûte maison",
      description: "Porc, volaille, pistaches, œufs",
      prix: 11.0,
      allergenes: ["gluten", "fruits-a-coque"],
      src: "/pate-en-croute.jpg",
    },
    {
      id: "30",
      nom: "Feuilleté aux fruits de mer",
      description: "Pâte feuilletée, crevettes, poisson, béchamel",
      prix: 16.0,
      allergenes: ["gluten", "crustaces", "poisson", "lactose"],
      src: "/feuillete-fruits-de-mer.jpg",
    },
  ],

  plats: [
    // --- Sans aucun allergène ---
    {
      id: "31",
      nom: "Poulet rôti aux herbes",
      description: "Poulet fermier, herbes de Provence, jus au thym",
      prix: 18.0,
      src: "/poulet-roti.jpg",
    },
    {
      id: "32",
      nom: "Steak frites",
      description: "Steak de bœuf, frites maison, salade verte",
      prix: 22.0,
      src: "/steak-frites.jpg",
    },
    {
      id: "33",
      nom: "Filet de bar en croûte de sel",
      description: "Filet de bar, gros sel, légumes grillés",
      prix: 28.0,
      allergenes: ["poisson"],
      src: "/filet-bar-sel.jpg",
    },

    {
      id: "34",
      nom: "Riz sauté aux légumes",
      description: "Riz basmati, légumes variés, épices douces",
      prix: 15.0,
      src: "/riz-saute-legumes.jpg",
    },
    {
      id: "35",
      nom: "Gratin de courgettes au parmesan",
      description: "Courgettes, parmesan, chapelure",
      prix: 16.0,
      allergenes: ["lactose", "gluten"],
      src: "/gratin-courgettes.jpg",
    },

    // --- Avec gluten ---
    {
      id: "36",
      nom: "Pâtes carbonara",
      description: "Spaghetti, lardons, crème, parmesan",
      prix: 17.0,
      allergenes: ["gluten", "lactose"],
      src: "/pates-carbonara.jpg",
    },

    {
      id: "37",
      nom: "Burger maison",
      description: "Pain brioché, steak, cheddar, salade, tomate",
      prix: 19.0,
      allergenes: ["gluten", "lactose"],
      src: "/burger-maison.jpg",
    },

    {
      id: "38",
      nom: "Pizza margherita",
      description: "Sauce tomate, mozzarella, basilic",
      prix: 15.0,
      allergenes: ["gluten", "lactose"],
      src: "/pizza-margherita.jpg",
    },

    // --- Avec lactose ---
    {
      id: "39",
      nom: "Magret de canard",
      description: "Magret de canard, sauce aux figues, purée maison",
      prix: 24.0,
      allergenes: ["lactose"],
      src: "/magret-canard.jpg",
    },
    {
      id: "40",
      nom: "Risotto aux champignons",
      description: "Risotto crémeux aux cèpes et parmesan",
      prix: 19.5,
      allergenes: ["lactose"],
      src: "/risotto-champignons.jpg",
    },
    {
      id: "41",
      nom: "Gratin dauphinois",
      description: "Pommes de terre, crème, ail, noix de muscade",
      prix: 16.0,
      allergenes: ["lactose"],
      src: "/gratin-dauphinois.jpg",
    },

    // --- Avec arachide ---
    {
      id: "42",
      nom: "Poulet satay",
      description: "Brochettes de poulet, sauce cacahuète, riz",
      prix: 18.0,
      allergenes: ["arachide"],
      src: "/poulet-satay.jpg",
    },
    {
      id: "43",
      nom: "Curry thaï au bœuf",
      description: "Bœuf, lait de coco, arachide, légumes",
      prix: 20.0,
      allergenes: ["arachide"],
      src: "/curry-thai-boeuf.jpg",
    },

    // --- Avec fruits à coque ---
    {
      id: "44",
      nom: "Canard aux noix et miel",
      description: "Magret de canard, noix, miel, sauce aigre-douce",
      prix: 25.0,
      allergenes: ["fruits-a-coque"],
      src: "/canard-noix-miel.jpg",
    },
    {
      id: "45",
      nom: "Saumon en croûte de pistaches",
      description: "Filet de saumon, pistaches, épinards",
      prix: 27.0,
      allergenes: ["fruits-a-coque", "poisson"],
      src: "/saumon-pistaches.jpg",
    },

    // --- Avec soja ---
    {
      id: "46",
      nom: "Tofu grillé sauce teriyaki",
      description: "Tofu ferme, sauce soja, riz, légumes",
      prix: 16.0,
      allergenes: ["soja"],
      src: "/tofu-teriyaki.jpg",
    },
    {
      id: "47",
      nom: "Bœuf sauté au soja",
      description: "Bœuf, brocolis, carottes, sauce soja",
      prix: 21.0,
      allergenes: ["soja"],
      src: "/boeuf-soja.jpg",
    },

    // --- Avec poisson ---
    {
      id: "48",
      nom: "Filet de saumon grillé",
      description: "Saumon atlantique, beurre citronné, asperges",
      prix: 26.0,
      allergenes: ["poisson", "lactose"],
      src: "/filet-saumon-grille.jpg",
    },

    {
      id: "49",
      nom: "Lotte au beurre blanc",
      description: "Queue de lotte, beurre blanc, riz pilaf",
      prix: 29.0,
      allergenes: ["poisson", "lactose"],
      src: "/lotte-beurre-blanc.jpg",
    },

    // --- Avec crustacés ---
    {
      id: "50",
      nom: "Risotto aux fruits de mer",
      description: "Risotto, crevettes, moules, calamars",
      prix: 28.0,
      allergenes: ["crustaces"],
      src: "/risotto-fruits-de-mer.jpg",
    },
    {
      id: "51",
      nom: "Homard grillé",
      description: "Homard breton, beurre à l'ail, pommes sautées",
      prix: 45.0,
      allergenes: ["crustaces", "lactose"],
      src: "/homard-grille.jpg",
    },

    // --- Avec moutarde ---
    {
      id: "52",
      nom: "Porc à la moutarde",
      description: "Filet mignon, sauce moutarde à l'ancienne, purée",
      prix: 22.0,
      allergenes: ["moutarde"],
      src: "/porc-moutarde.jpg",
    },
    {
      id: "53",
      nom: "Rôti de bœuf sauce moutarde",
      description: "Rôti de bœuf, sauce moutarde au poivre, légumes",
      prix: 24.0,
      allergenes: ["moutarde"],
      src: "/roti-boeuf-moutarde.jpg",
    },

    // --- Avec sésame ---
    {
      id: "54",
      nom: "Poulet au sésame",
      description: "Poulet laqué, graines de sésame, riz cantonais",
      prix: 19.0,
      allergenes: ["sesame"],
      src: "/poulet-sesame.jpg",
    },
    {
      id: "55",
      nom: "Buddha bowl au sésame",
      description: "Quinoa, légumes, tofu, graines de sésame",
      prix: 17.0,
      allergenes: ["sesame", "soja"],
      src: "/buddha-bowl-sesame.jpg",
    },

    // --- Avec sulfites ---
    {
      id: "56",
      nom: "Côtes d'agneau grillées",
      description: "Côtes d'agneau, romarin, légumes grillés",
      prix: 26.0,
      allergenes: ["sulfites"],
      src: "/cotes-agneau.jpg",
    },
    {
      id: "57",
      nom: "Cassoulet toulousain",
      description: "Haricots blancs, saucisse, confit de canard",
      prix: 22.0,
      allergenes: ["sulfites"],
      src: "/cassoulet.jpg",
    },

    // --- Combinaisons d'allergènes ---
    {
      id: "58",
      nom: "Poulet aux amandes et soja",
      description: "Poulet, amandes, sauce soja, riz",
      prix: 20.0,
      allergenes: ["fruits-a-coque", "soja"],
      src: "/poulet-amandes-soja.jpg",
    },
    {
      id: "59",
      nom: "Pâtes aux fruits de mer",
      description: "Linguine, crevettes, moules, sauce crème",
      prix: 27.0,
      allergenes: ["gluten", "crustaces", "lactose"],
      src: "/pates-fruits-de-mer.jpg",
    },
    {
      id: "60",
      nom: "Canard laqué aux cacahuètes",
      description: "Magret de canard, sauce cacahuète, sésame",
      prix: 26.0,
      allergenes: ["arachide", "sesame"],
      src: "/canard-laque-cacahuetes.jpg",
    },
    {
      id: "61",
      nom: "Burger au saumon fumé",
      description: "Pain brioché, saumon fumé, fromage frais",
      prix: 21.0,
      allergenes: ["gluten", "poisson", "lactose"],
      src: "/burger-saumon-fume.jpg",
    },
    {
      id: "62",
      nom: "Pizza aux fruits de mer",
      description: "Pâte à pizza, crevettes, calamars, mozzarella",
      prix: 22.0,
      allergenes: ["gluten", "crustaces", "lactose"],
      src: "/pizza-fruits-de-mer.jpg",
    },
  ],

  desserts: [
    // --- Sans aucun allergène ---
    {
      id: "63",
      nom: "Sorbet citron",
      description: "Sorbet rafraîchissant au citron frais",
      prix: 6.0,
      src: "/sorbet-citron.jpg",
    },
    {
      id: "64",
      nom: "Salade de fruits frais",
      description: "Fruits de saison coupés en dés",
      prix: 7.0,
      src: "/salade-fruits-frais.jpg",
    },
    {
      id: "65",
      nom: "Mousse au chocolat noir",
      description: "Chocolat noir 70%, œufs, sucre",
      prix: 8.0,
      src: "/mousse-chocolat-noir.jpg",
    },
    {
      id: "66",
      nom: "Pêche Melba",
      description: "Pêche, sorbet framboise, coulis",
      prix: 9.0,
      src: "/peche-melba.jpg",
    },
    {
      id: "67",
      nom: "Ananas rôti",
      description: "Ananas, vanille, sucre de canne",
      prix: 7.5,
      src: "/ananas-roti.jpg",
    },

    // --- Avec gluten ---
    {
      id: "68",
      nom: "Fondant au chocolat",
      description: "Cœur coulant au chocolat noir, glace vanille",
      prix: 8.5,
      allergenes: ["gluten", "lactose"],
      src: "/fondant-chocolat.jpg",
    },

    {
      id: "69",
      nom: "Tarte tatin",
      description: "Tarte aux pommes caramélisées, crème fraîche",
      prix: 7.5,
      allergenes: ["gluten", "lactose"],
      src: "/tarte-tatin.jpg",
    },

    {
      id: "70",
      nom: "Crème brûlée",
      description: "Crème vanille, caramel croustillant",
      prix: 7.0,
      allergenes: ["gluten", "lactose"],
      src: "/creme-brulee.jpg",
    },

    // --- Avec lactose ---
    {
      id: "71",
      nom: "Île flottante",
      description: "Meringue pochée, crème anglaise, caramel",
      prix: 8.0,
      allergenes: ["lactose"],
      src: "/ile-flottante.jpg",
    },
    {
      id: "72",
      nom: "Tiramisu classique",
      description: "Mascarpone, café, cacao, biscuits",
      prix: 9.0,
      allergenes: ["lactose", "gluten"],
      src: "/tiramisu.jpg",
    },

    {
      id: "73",
      nom: "Panna cotta",
      description: "Crème vanille, coulis de fruits rouges",
      prix: 7.5,
      allergenes: ["lactose"],
      src: "/panna-cotta.jpg",
    },

    // --- Avec arachide ---
    {
      id: "74",
      nom: "Glace à la cacahuète",
      description: "Glace artisanale à la cacahuète grillée",
      prix: 6.5,
      allergenes: ["arachide", "lactose"],
      src: "/glace-cacahuete.jpg",
    },

    {
      id: "75",
      nom: "Brownie aux cacahuètes",
      description: "Brownie au chocolat, cacahuètes caramélisées",
      prix: 8.0,
      allergenes: ["arachide"],
      src: "/brownie-cacahuetes.jpg",
    },

    // --- Avec fruits à coque ---
    {
      id: "76",
      nom: "Tarte aux noix de pécan",
      description: "Noix de pécan caramélisées, pâte sablée",
      prix: 8.5,
      allergenes: ["fruits-a-coque", "gluten"],
      src: "/tarte-noix-pecan.jpg",
    },

    {
      id: "77",
      nom: "Parfait aux amandes",
      description: "Amandes grillées, miel, yaourt",
      prix: 7.0,
      allergenes: ["fruits-a-coque", "lactose"],
      src: "/parfait-amandes.jpg",
    },

    {
      id: "78",
      nom: "Gâteau aux noisettes",
      description: "Gâteau moelleux aux noisettes torréfiées",
      prix: 7.5,
      allergenes: ["fruits-a-coque"],
      src: "/gateau-noisettes.jpg",
    },

    // --- Avec soja ---
    {
      id: "79",
      nom: "Crème dessert au soja",
      description: "Crème végétale au soja, vanille",
      prix: 5.5,
      allergenes: ["soja"],
      src: "/creme-dessert-soja.jpg",
    },
    {
      id: "80",
      nom: "Mousse au tofu soyeux",
      description: "Tofu soyeux, chocolat, sucre",
      prix: 7.0,
      allergenes: ["soja"],
      src: "/mousse-tofu.jpg",
    },

    // --- Avec poisson (rare mais possible) ---
    {
      id: "81",
      nom: "Terrine de poisson en gelée",
      description: "Terrine de saumon, gelée d'aspic",
      prix: 10.0,
      allergenes: ["poisson"],
      src: "/terrine-poisson-gelée.jpg",
    },

    // --- Avec crustacés (rare mais possible) ---
    {
      id: "82",
      nom: "Biscuit aux crevettes",
      description: "Biscuit salé-sucré aux crevettes séchées",
      prix: 6.0,
      allergenes: ["crustaces"],
      src: "/biscuit-crevettes.jpg",
    },

    // --- Avec moutarde (rare mais possible) ---
    {
      id: "83",
      nom: "Pain d'épices à la moutarde",
      description: "Pain d'épices, moutarde douce, miel",
      prix: 6.5,
      allergenes: ["moutarde", "gluten"],
      src: "/pain-epices-moutarde.jpg",
    },

    // --- Avec sésame ---
    {
      id: "84",
      nom: "Halva au sésame",
      description: "Pâte de sésame, miel, pistaches",
      prix: 7.0,
      allergenes: ["sesame", "fruits-a-coque"],
      src: "/halva-sesame.jpg",
    },

    {
      id: "85",
      nom: "Cookie au sésame",
      description: "Cookie croustillant, graines de sésame noir",
      prix: 5.0,
      allergenes: ["sesame"],
      src: "/cookie-sesame.jpg",
    },

    // --- Avec sulfites ---
    {
      id: "86",
      nom: "Abricots secs caramélisés",
      description: "Abricots secs, sucre, vanille",
      prix: 6.0,
      allergenes: ["sulfites"],
      src: "/abricots-secs.jpg",
    },
    {
      id: "87",
      nom: "Gâteau aux fruits confits",
      description: "Fruits confits, rhum, pâte sablée",
      prix: 8.0,
      allergenes: ["sulfites", "gluten"],
      src: "/gateau-fruits-confits.jpg",
    },

    // --- Combinaisons d'allergènes ---
    {
      id: "88",
      nom: "Tarte aux amandes et chocolat",
      description: "Pâte sablée, crème d'amandes, chocolat",
      prix: 9.0,
      allergenes: ["gluten", "fruits-a-coque", "lactose"],
      src: "/tarte-amandes-chocolat.jpg",
    },
    {
      id: "89",
      nom: "Crème glacée aux cacahuètes et soja",
      description: "Glace soja, cacahuètes, caramel",
      prix: 7.5,
      allergenes: ["arachide", "soja"],
      src: "/glace-cacahuetes-soja.jpg",
    },
    {
      id: "90",
      nom: "Baklava",
      description: "Pâte filo, noix, miel, beurre",
      prix: 8.5,
      allergenes: ["gluten", "fruits-a-coque", "lactose"],
      src: "/baklava.jpg",
    },
    {
      id: "91",
      nom: "Muffin aux noix et chocolat",
      description: "Muffin, noix, pépites de chocolat",
      prix: 6.5,
      allergenes: ["gluten", "fruits-a-coque", "lactose"],
      src: "/muffin-noix-chocolat.jpg",
    },
  ],

  boissons: [
    // --- Eaux et softs ---
    {
      id: "92",
      nom: "Eau minérale plate",
      description: "Eau minérale naturelle 50cl",
      prix: 3.5,
    },
    {
      id: "93",
      nom: "Eau minérale gazeuse",
      description: "Eau minérale pétillante 50cl",
      prix: 3.5,
    },
    {
      id: "94",
      nom: "Coca-Cola",
      description: "Coca-Cola original 33cl",
      prix: 4.0,
    },
    {
      id: "95",
      nom: "Coca-Cola Zéro",
      description: "Coca-Cola sans sucre 33cl",
      prix: 4.0,
    },
    {
      id: "96",
      nom: "Ice Tea Pêche",
      description: "Ice Tea à la pêche 33cl",
      prix: 4.0,
    },
    {
      id: "97",
      nom: "Limonade maison",
      description: "Limonade au citron frais, sucre de canne",
      prix: 5.0,
    },
    {
      id: "98",
      nom: "Jus d'orange pressé",
      description: "Oranges fraîchement pressées",
      prix: 5.5,
    },
    {
      id: "99",
      nom: "Jus de pomme artisanal",
      description: "Pommes locales pressées",
      prix: 5.0,
    },
    {
      id: "100",
      nom: "Sirop de menthe",
      description: "Sirop de menthe frais, eau plate",
      prix: 4.0,
    },

    // --- Boissons chaudes ---
    {
      id: "101",
      nom: "Espresso",
      description: "Café espresso arabica",
      prix: 2.5,
    },
    {
      id: "102",
      nom: "Café allongé",
      description: "Café allongé arabica",
      prix: 2.5,
    },
    {
      id: "103",
      nom: "Cappuccino",
      description: "Espresso, lait mousseux, cacao",
      prix: 4.5,
    },
    {
      id: "104",
      nom: "Chocolat chaud",
      description: "Chocolat noir fondu, lait, crème",
      prix: 5.0,
    },
    {
      id: "105",
      nom: "Thé vert",
      description: "Thé vert jasmin",
      prix: 4.0,
    },
    {
      id: "106",
      nom: "Thé noir Earl Grey",
      description: "Thé noir bergamote",
      prix: 4.0,
    },
    {
      id: "107",
      nom: "Infusion camomille",
      description: "Fleurs de camomille bio",
      prix: 4.0,
    },
    {
      id: "108",
      nom: "Infusion verveine",
      description: "Feuilles de verveine citronnée",
      prix: 4.0,
    },

    // --- Boissons alcoolisées ---
    {
      id: "109",
      nom: "Verre de vin rouge",
      description: "Verre de vin rouge 15cl",
      prix: 7.0,
    },
    {
      id: "110",
      nom: "Verre de vin blanc",
      description: "Verre de vin blanc 15cl",
      prix: 7.0,
    },
    {
      id: "111",
      nom: "Verre de vin rosé",
      description: "Verre de vin rosé 15cl",
      prix: 7.0,
    },
    {
      id: "112",
      nom: "Demi-bière",
      description: "Demi-bière pression 25cl",
      prix: 4.5,
    },
    {
      id: "113",
      nom: "Pinte de bière",
      description: "Pinte de bière pression 50cl",
      prix: 8.0,
    },
    {
      id: "114",
      nom: "Kir royal",
      description: "Crémant, crème de cassis",
      prix: 9.0,
    },
    {
      id: "115",
      nom: "Mojito",
      description: "Rhum blanc, menthe, citron vert, sucre",
      prix: 10.0,
    },
    {
      id: "116",
      nom: "Mojito sans alcool",
      description: "Menthe, citron vert, sucre, eau gazeuse",
      prix: 7.0,
    },
    {
      id: "117",
      nom: "Spritz",
      description: "Prosecco, Aperol, eau gazeuse",
      prix: 10.0,
    },
    {
      id: "118",
      nom: "Whisky Coca",
      description: "Whisky, Coca-Cola, glaçons",
      prix: 11.0,
    },
    {
      id: "119",
      nom: "Coupe de champagne",
      description: "Champagne brut 12cl",
      prix: 12.0,
    },
    {
      id: "120",
      nom: "Limoncello",
      description: "Limoncello italien maison",
      prix: 8.0,
    },

    // --- Cocktails sans alcool ---
    {
      id: "121",
      nom: "Virgin Mojito",
      description: "Menthe, citron vert, sucre, eau gazeuse",
      prix: 7.0,
    },
    {
      id: "122",
      nom: "Smoothie tropical",
      description: "Mangue, ananas, banane, lait de coco",
      prix: 8.0,
    },
    {
      id: "123",
      nom: "Lait de coco frais",
      description: "Lait de coco naturel",
      prix: 5.0,
    },
    {
      id: "124",
      nom: "Citronnade maison",
      description: "Citron, sucre, eau, menthe",
      prix: 5.5,
    },
    {
      id: "125",
      nom: "Milk-shake à la vanille",
      description: "Glace vanille, lait, crème fouettée",
      prix: 7.0,
    },
  ],
} satisfies Menu;

import { component$, type QRL, useSignal } from "@builder.io/qwik";
import { server$ } from "@builder.io/qwik-city";
import { inlineTranslate } from "qwik-speak";
import * as v from "valibot";
import styles from "./main.module.css";

interface SearchBoxProps {
  onSearch: QRL<(query: string) => void>;
  isLoading: boolean;
}
const _StringSchema = v.pipe(v.string(), v.empty("The string must be empty."));
const SQL_KEYWORDS = [
  "SELECT",
  "FROM",
  "WHERE",
  "OFFSET",
  "INSERT",
  "UPDATE",
  "DELETE",
  "DROP",
];

const SearchBoxInputSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(3, "search.query.tooShort@@La requête est trop courte"),
  v.maxLength(250, "search.query.tooLong@@La requête est trop longue"),
  v.check((value) => {
    const upper = value.toUpperCase();
    const tokens = upper.split(/[^a-zA-Z0-9_À-ÖØ-öø-ÿ]+/);
    return !SQL_KEYWORDS.some((kw) => tokens.includes(kw));
  }, "search.query.invalid@@Caractères ou mots non autorisés"),
);

const searchBoxParser = v.safeParser(SearchBoxInputSchema);

const InputValidation = server$((query: string): string => {
  const result = searchBoxParser(query);
  if (!result.success) {
    throw new Error(result.issues[0].message);
  }
  return result.output;
});

export default component$<SearchBoxProps>(({ onSearch, isLoading }) => {
  const t = inlineTranslate();
  const query = useSignal("");
  const error = useSignal("");

  return (
    <form
      preventdefault:submit
      onSubmit$={async () => {
        // Guard : empêche une nouvelle soumission pendant le chargement
        if (isLoading) return;

        try {
          const validated = await InputValidation(query.value);
          error.value = "";
          onSearch(validated);
        } catch (err: unknown) {
          error.value = err instanceof Error ? err.message : String(err);
        }
      }}
      class={styles.searchForm}
    >
      <div class={styles.searchInputWrapper}>
        <input
          type="text"
          value={query.value}
          onInput$={(e) => {
            query.value = (e.target as HTMLInputElement).value;
            // Réinitialise l'erreur dès que l'utilisateur modifie le champ
            if (error.value) error.value = "";
          }}
          placeholder={t("search.placeholder@@Décrivez vos envies...")}
          class={styles.searchInput}
          disabled={isLoading}
          aria-invalid={error.value ? "true" : "false"}
          aria-describedby={error.value ? "search-error" : undefined}
        />
        <button
          type="submit"
          disabled={isLoading || !query.value.trim()}
          class={styles.searchButton}
        >
          {isLoading
            ? t("search.loading@@Recherche...")
            : t("search.submit@@Trouver mon plat")}
        </button>
      </div>

      {error.value && (
        <p id="search-error" class={styles.errorText} role="alert">
          {error.value}
        </p>
      )}
    </form>
  );
});

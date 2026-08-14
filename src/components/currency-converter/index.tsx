import {
  component$,
  Resource,
  useResource$,
  useSignal,
  useTask$,
} from "@builder.io/qwik";
import { inlineTranslate, useFormatNumber } from "qwik-speak";
import * as v from "valibot";
import {
  type Amount,
  type Currency,
  CurrencyConverterInputSchema,
  CurrencySchema,
  type ExchangeRateResponse,
  ExchangeRateResponseSchema,
} from "./Shemas";

export default component$(() => {
  const amount = useSignal<Amount>(1000);
  const fromCurrency = useSignal<Currency>("COP");
  const toCurrency = useSignal<Currency>("USD");
  const validationError = useSignal<string | null>(null);
  const retryTrigger = useSignal(0);

  const t = inlineTranslate();
  const fn = useFormatNumber();

  useTask$(({ track }) => {
    track(() => [amount.value, fromCurrency.value, toCurrency.value]);

    const result = v.safeParse(CurrencyConverterInputSchema, {
      amount: amount.value,
      fromCurrency: fromCurrency.value,
      toCurrency: toCurrency.value,
    });

    if (result.success) {
      validationError.value = null;
    } else {
      validationError.value = result.issues.map((i) => i.message).join(", ");
    }
  });

  const ratesResource = useResource$(async ({ track }) => {
    // track retryTrigger pour qu'un incrément force un re-fetch.
    track(() => retryTrigger.value);
    try {
      const response = await fetch("https://open.er-api.com/v6/latest/COP");
      const json: unknown = await response.json();
      const result = v.safeParse(ExchangeRateResponseSchema, json);

      if (!result.success) {
        console.error(result.issues);
        throw new Error("API invalide");
      }

      return result.output;
    } catch (error) {
      console.error("Erreur API:", error);
      throw error;
    }
  });

  const convertCurrency = (
    rates: Record<string, number>,
    amount: Amount,
    from: Currency,
    to: Currency,
  ): number => {
    if (!rates) return 0;
    if (from === to) return amount;

    // `rates` exprime la valeur de 1 COP dans chaque devise cible
    // (base COP). Pour convertir `from` -> `to`, on passe par le COP :
    //   amountInCOP = from === "COP" ? amount : amount / rates[from]
    //   result       = to   === "COP" ? amountInCOP : amountInCOP * rates[to]
    const amountInCOP = from === "COP" ? amount : amount / rates[from];

    return to === "COP" ? amountInCOP : amountInCOP * rates[to];
  };

  return (
    <div class="currency-converter">
      <h2>{t("currency.title@@Convertisseur de devises (COP)")}</h2>

      <Resource
        value={ratesResource}
        onPending={() => (
          <div class="loading">
            {t("currency.loading@@Chargement des taux de change...")}
          </div>
        )}
        onRejected={(error) => (
          <div class="error">
            {t("currency.error_prefix@@Erreur:")}{" "}
            {String(error?.message ?? error)}
            <button type="button" onClick$={() => retryTrigger.value++}>
              {t("currency.retry@@Réessayer")}
            </button>
          </div>
        )}
        onResolved={(data: ExchangeRateResponse) => {
          // Garde anti-NaN : l'input number peut temporairement produire
          // une valeur vide que Qwik coerce en NaN. On affiche 0 dans ce cas
          // tout en conservant amount.value dans le bind pour l'édition.
          const safeAmount: number = Number.isNaN(amount.value)
            ? 0
            : amount.value;

          const convertedAmount = convertCurrency(
            data.rates,
            safeAmount as Amount,
            fromCurrency.value,
            toCurrency.value,
          );

          return (
            <div class="converter-form">
              <div class="rates-info">
                <p>
                  {t("currency.last_update@@Dernière mise à jour:")}{" "}
                  {data.time_last_update_utc}
                </p>
                <p>
                  {t("currency.next_update@@Prochaine mise à jour:")}{" "}
                  {data.time_next_update_utc}
                </p>
              </div>

              {validationError.value && (
                <div class="error">{validationError.value}</div>
              )}

              <div class="input-group">
                <label for="amount-input">
                  {t("currency.amount_label@@Montant:")}
                </label>
                <input
                  id="amount-input"
                  type="number"
                  bind:value={amount}
                  min="0"
                  step="0.01"
                />
              </div>

              <div class="input-group">
                <label for="from-currency-select">
                  {t("currency.from_label@@De:")}
                </label>
                <select id="from-currency-select" bind:value={fromCurrency}>
                  <option value="COP">COP - Peso colombien</option>
                  <option value="USD">USD - Dollar américain</option>
                  <option value="EUR">EUR - Euro</option>
                </select>
              </div>

              <div class="input-group">
                <label for="to-currency-select">
                  {t("currency.to_label@@Vers:")}
                </label>
                <select id="to-currency-select" bind:value={toCurrency}>
                  <option value="USD">USD - Dollar américain</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="COP">COP - Peso colombien</option>
                </select>
              </div>

              {!validationError.value && (
                <div class="result">
                  <h3>{t("currency.result_label@@Résultat:")}</h3>
                  <p class="converted-amount">
                    {fn(safeAmount, {
                      style: "currency",
                      currency: fromCurrency.value,
                    })}{" "}
                    {fromCurrency.value} ={" "}
                    {fn(convertedAmount, {
                      style: "currency",
                      currency: toCurrency.value,
                    })}{" "}
                    {toCurrency.value}
                  </p>
                </div>
              )}

              <div class="rates-table">
                <h3>
                  {t("currency.rates_title@@Taux de change disponibles:")}
                </h3>
                <table>
                  <thead>
                    <tr>
                      <th>{t("currency.table_currency@@Devise")}</th>
                      <th>{t("currency.table_rate@@Taux (1 COP)")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(data.rates)
                      .filter(([code]) =>
                        CurrencySchema.options.includes(code as Currency),
                      )
                      .map(([code, rate]) => (
                        <tr key={code}>
                          <td>{code}</td>
                          <td>{rate.toFixed(6)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }}
      />
    </div>
  );
});

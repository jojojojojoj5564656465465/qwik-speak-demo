import * as v from "valibot";

const RateSchemas = v.object({
  USD: v.pipe(v.number(), v.maxValue(1)),
  EUR: v.pipe(v.number(), v.maxValue(1)),
});

export const ExchangeRateResponseSchema = v.object({
  result: v.literal("success"),
  base_code: v.literal("COP"),
  rates: RateSchemas,
});

export type ExchangeRateResponse = v.InferOutput<
  typeof ExchangeRateResponseSchema
>;

export const CurrencySchema = v.picklist(["COP", "USD", "EUR"]);

export type Currency = v.InferOutput<typeof CurrencySchema>;

export const AmountSchema = v.pipe(
  v.number(),
  v.minValue(1000, "Amount must be above 1,000"),
  v.maxValue(1000000, "Amount must be less than 1,000,000"),
  v.finite("Amount must be a finite number"),
);

export type Amount = v.InferOutput<typeof AmountSchema>;

export const CurrencyConverterInputSchema = v.strictObject({
  amount: AmountSchema,
  fromCurrency: CurrencySchema,
  toCurrency: CurrencySchema,
});

export type CurrencyConverterInput = v.InferOutput<
  typeof CurrencyConverterInputSchema
>;

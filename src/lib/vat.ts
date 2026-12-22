import { round2 } from './format';

export interface InclusiveVatBreakdown {
  gross25: number;
  gross15: number;
  gross0: number;
  vat25: number;
  vat15: number;
  vat0: number;
  net25: number;
  net15: number;
  net0: number;
}

/**
 * Calculates Norwegian VAT-inclusive breakdown from a gross total and percentage splits.
 * Inclusive VAT formulas: 25% -> gross * 25 / 125, 15% -> gross * 15 / 115, 0% -> 0.
 */
export function calculateInclusiveVat(
  grossSales: number,
  share25Pct: number,
  share15Pct: number,
  share0Pct: number = Math.max(0, 100 - share25Pct - share15Pct)
): InclusiveVatBreakdown {
  const gross = round2(Math.max(0, grossSales));
  const totalShare = share25Pct + share15Pct + share0Pct;
  const norm25 = totalShare > 0 ? share25Pct / totalShare : 0;
  const norm15 = totalShare > 0 ? share15Pct / totalShare : 0;

  const gross25 = round2(gross * norm25);
  const gross15 = round2(gross * norm15);
  const gross0 = round2(Math.max(0, gross - gross25 - gross15));

  const vat25 = round2((gross25 * 25) / 125);
  const vat15 = round2((gross15 * 15) / 115);
  const vat0 = 0;

  const net25 = round2(gross25 - vat25);
  const net15 = round2(gross15 - vat15);
  const net0 = gross0;

  return {
    gross25,
    gross15,
    gross0,
    vat25,
    vat15,
    vat0,
    net25,
    net15,
    net0,
  };
}

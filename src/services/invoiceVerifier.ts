import type {
  InvoiceLineItem,
  InvoiceVerificationResult,
  VerifiedLineItem,
} from "../types";

const EPSILON = 0.01;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Deterministic invoice arithmetic verifier.
 * Runs exact numeric checks so arithmetic is never left to AI estimation.
 */
export function verifyInvoiceArithmetic(
  items: InvoiceLineItem[],
  statedTotal: number | null,
  statedTax: number | null,
  currency = "RWF"
): InvoiceVerificationResult {
  const safeItems = Array.isArray(items) ? items : [];
  const discrepancyNotes: string[] = [];
  let sum = 0;
  let hasAnyComputedLine = false;

  const lineItems: VerifiedLineItem[] = safeItems.map((item) => {
    const qty =
      typeof item.quantity === "number" && Number.isFinite(item.quantity)
        ? item.quantity
        : null;
    const unit =
      typeof item.unitPrice === "number" && Number.isFinite(item.unitPrice)
        ? item.unitPrice
        : null;
    const stated =
      typeof item.statedSubtotal === "number" &&
      Number.isFinite(item.statedSubtotal)
        ? item.statedSubtotal
        : null;

    const computedSubtotal =
      qty !== null && unit !== null ? round2(qty * unit) : null;

    if (computedSubtotal !== null) {
      sum += computedSubtotal;
      hasAnyComputedLine = true;
    } else if (stated !== null) {
      sum += stated;
      hasAnyComputedLine = true;
    }

    let matchesStated: boolean | null = null;
    let difference: number | null = null;
    if (computedSubtotal !== null && stated !== null) {
      difference = round2(stated - computedSubtotal);
      matchesStated = Math.abs(difference) <= EPSILON;
      if (!matchesStated) {
        discrepancyNotes.push(
          `"${item.description}": ${qty} × ${unit} = ${computedSubtotal} ${currency}, but document shows ${stated} ${currency} (diff ${difference > 0 ? "+" : ""}${difference}).`
        );
      }
    }

    return {
      description: item.description,
      quantity: qty,
      unitPrice: unit,
      statedSubtotal: stated,
      computedSubtotal,
      matchesStated,
      difference,
    };
  });

  const safeTax =
    typeof statedTax === "number" && Number.isFinite(statedTax)
      ? round2(statedTax)
      : null;
  const safeTotal =
    typeof statedTotal === "number" && Number.isFinite(statedTotal)
      ? round2(statedTotal)
      : null;

  const computedItemsSum = hasAnyComputedLine ? round2(sum) : null;
  const computedTotal =
    computedItemsSum !== null
      ? round2(computedItemsSum + (safeTax ?? 0))
      : null;

  let totalMatches: boolean | null = null;
  let totalDifference: number | null = null;
  if (computedTotal !== null && safeTotal !== null) {
    totalDifference = round2(safeTotal - computedTotal);
    totalMatches = Math.abs(totalDifference) <= EPSILON;
    if (!totalMatches) {
      discrepancyNotes.push(
        `Grand total check: calculated ${computedTotal} ${currency}${safeTax ? ` (including tax ${safeTax})` : ""}, but document states ${safeTotal} ${currency} (diff ${totalDifference > 0 ? "+" : ""}${totalDifference}).`
      );
    }
  }

  return {
    hasLineItems: lineItems.length > 0,
    currency: currency || "RWF",
    lineItems,
    computedItemsSum,
    statedTax: safeTax,
    computedTotal,
    statedTotal: safeTotal,
    totalMatches,
    totalDifference,
    discrepancyNotes,
  };
}

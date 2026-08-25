// All on-chain amounts live in the ledger as signed integer base units rendered
// as decimal strings (never floats). These helpers convert between human decimal
// strings and base units exactly, erroring on any precision loss.

const DECIMAL_RE = /^-?(\d+)(?:\.(\d+))?$/;

/** "1.5" with 18 decimals -> 1500000000000000000n. Throws on precision loss or bad input. */
export function parseAmount(human: string, decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 78) {
    throw new Error(`invalid decimals: ${decimals}`);
  }
  const trimmed = human.trim();
  const match = DECIMAL_RE.exec(trimmed);
  if (!match) throw new Error(`invalid decimal amount: ${JSON.stringify(human)}`);
  const negative = trimmed.startsWith("-");
  const whole = match[1] ?? "0";
  const frac = match[2] ?? "";
  if (frac.length > decimals) {
    const excess = frac.slice(decimals);
    if (/[^0]/.test(excess)) {
      throw new Error(
        `amount ${JSON.stringify(human)} has more than ${decimals} fractional digits`,
      );
    }
  }
  const fracPadded = frac.slice(0, decimals).padEnd(decimals, "0");
  const base = BigInt(whole + fracPadded);
  return negative ? -base : base;
}

/** 1500000000000000000n with 18 decimals -> "1.5" (trailing zeros trimmed, at least one digit). */
export function formatAmount(base: bigint | string, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 78) {
    throw new Error(`invalid decimals: ${decimals}`);
  }
  let value = typeof base === "bigint" ? base : BigInt(base);
  const negative = value < 0n;
  if (negative) value = -value;
  const digits = value.toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, digits.length - decimals);
  let frac = decimals === 0 ? "" : digits.slice(digits.length - decimals).replace(/0+$/, "");
  const result = frac.length > 0 ? `${whole}.${frac}` : whole;
  return negative ? `-${result}` : result;
}

/** Ledger storage form: base-unit bigint as decimal string. */
export function toBaseString(value: bigint): string {
  return value.toString();
}

export function fromBaseString(value: string): bigint {
  if (!/^-?\d+$/.test(value)) throw new Error(`invalid base amount: ${JSON.stringify(value)}`);
  return BigInt(value);
}

export function addBase(a: string, b: string): string {
  return (fromBaseString(a) + fromBaseString(b)).toString();
}

export function negateBase(a: string): string {
  return (-fromBaseString(a)).toString();
}

/** Sum of base-unit strings; the double-entry invariant checker sums groups to zero with this. */
export function sumBase(values: Iterable<string>): string {
  let total = 0n;
  for (const v of values) total += fromBaseString(v);
  return total.toString();
}

const CENTS_DIGITS = 2;
const SMALL_DIGITS = 4;
const SMALL_AMOUNT = 0.01;

export function formatUsd(amount: number): string {
    const digits = amount !== 0 && Math.abs(amount) < SMALL_AMOUNT ? SMALL_DIGITS : CENTS_DIGITS;
    return `${amount < 0 ? "-" : ""}$${Math.abs(amount).toFixed(digits)}`;
}

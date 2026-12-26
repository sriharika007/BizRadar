const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const plain = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** Rs 1,20,000 in Indian grouping, with a true minus sign. */
export const inr = (n: number) => rupees.format(Object.is(Math.round(n), -0) ? 0 : Math.round(n)).replace("-", "−");
export const num = (n: number) => plain.format(n);

/** For chart axes: 1.2 lakh, 45 thousand. */
export function inrShort(n: number) {
  const size = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (size >= 1e7) return `${sign}₹${plain.format(size / 1e7)} cr`;
  if (size >= 1e5) return `${sign}₹${plain.format(size / 1e5)} lakh`;
  if (size >= 1e3) return `${sign}₹${plain.format(size / 1e3)}k`;
  return `${sign}₹${Math.round(size)}`;
}

export const months = (n: number) => `${n < 10 ? n.toFixed(1) : Math.round(n)} months`;
export const metres = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${plain.format(Math.round(m / 100) / 10)} km`);
export const count = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;

export function age(seconds: number) {
  if (seconds < 3600) return count(Math.max(1, Math.floor(seconds / 60)), "minute");
  if (seconds < 86_400) return count(Math.floor(seconds / 3600), "hour");
  return count(Math.floor(seconds / 86_400), "day");
}

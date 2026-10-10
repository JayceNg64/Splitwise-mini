export const money = (amount: number | bigint) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
export const signedMoney = (amount: number) =>
  `${amount > 0 ? "+" : ""}${money(amount)}`;
export function parseMoney(value: string): number {
  if (!/^\d+$/.test(value.trim()))
    throw new Error("Số tiền phải là số nguyên dương theo đơn vị đồng.");
  const amount = Number(value);
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw new Error("Số tiền không hợp lệ hoặc vượt giới hạn an toàn.");
  return amount;
}
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const dateLabel = (date: string) => date.split("-").reverse().join("/");

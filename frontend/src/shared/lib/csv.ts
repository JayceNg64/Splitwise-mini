/** Keep user-provided text literal when opened by spreadsheet applications. */
export function csvCell(value: string | number) {
  const text = String(value);
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function csvDocument(rows: (string | number)[][]) {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

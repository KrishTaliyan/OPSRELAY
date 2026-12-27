/**
 * Places where a spreadsheet could start reading a formula: the beginning of a value, and after
 * a character that some spreadsheets are set to split cells on. Full-width signs count too. So do
 * signs behind quotes, which a spreadsheet drops when they open a cell.
 */
const FORMULA_START = /(^|[;\t\r\n])(?=[\s"]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20])/g;

/** The apostrophe makes a spreadsheet treat what follows as text. */
const toCell = (value) => `"${String(value ?? '').replace(FORMULA_START, "$1'").replaceAll('"', '""')}"`;

const toLine = (values) => `${values.map(toCell).join(',')}\r\n`;

/** Builds a CSV file that is safe to open in a spreadsheet. `columns` lists [header, value of a row]. */
export const toCsv = (columns, rows) =>
  [columns.map(([header]) => header), ...rows.map((row) => columns.map(([, valueOf]) => valueOf(row)))]
    .map(toLine)
    .join('');

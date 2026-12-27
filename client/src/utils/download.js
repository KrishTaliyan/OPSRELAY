/** Saves CSV text as a file. Without the byte order mark, Excel garbles accented letters. */
export function saveCsv(csv, fileName) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // Some browsers start reading the file only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

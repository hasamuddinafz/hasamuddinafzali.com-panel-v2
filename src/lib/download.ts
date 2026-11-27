/** Saves data that is already in the page as a file. */
export function downloadBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const downloadText = (fileName: string, text: string) =>
  downloadBlob(fileName, new Blob([text], { type: "text/plain;charset=utf-8" }));

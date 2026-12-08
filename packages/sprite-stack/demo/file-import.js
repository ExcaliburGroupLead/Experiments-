/** Wire local JSON import without letting pending work outlive its demo scene. */
export function createFileImport({ isDisposed, loadAsset, attach, reportError }) {
  let intent = 0;
  async function importFile(file) {
    if (isDisposed() || !file) return;
    const selection = ++intent;
    try {
      if (file.size > 32 * 1024 * 1024) throw Error('File exceeds 32 MiB limit');
      const source = await file.text();
      if (isDisposed()) return;
      const data = JSON.parse(source);
      if (data?.slices?.some?.(slice => slice?.format === 'png')) {
        throw Error('Use a served manifest URL for PNG images; file imports support embedded RGBA.');
      }
      const asset = await loadAsset(data);
      if (isDisposed()) {
        asset.dispose();
        return;
      }
      // Successful older imports stay in the library, but cannot change the preview.
      attach(asset, file, { activate: selection === intent, label: data.name || file.name || asset.name });
    } catch (error) {
      if (!isDisposed() && selection === intent) reportError(error);
    }
  }
  importFile.keepPreview = () => { intent++; };
  return importFile;
}

/** Release the picker value after taking the File so the same path can be retried. */
export function takeSelectedFile(input) {
  const file = input.files[0];
  if (file) input.value = '';
  return file;
}

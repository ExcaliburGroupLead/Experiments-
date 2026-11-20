/** Wire local JSON import without letting pending work outlive its demo scene. */
export function createFileImport({ isDisposed, loadAsset, attach, reportError }) {
  return async function importFile(file) {
    if (isDisposed() || !file) return;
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
      attach(asset, file);
    } catch (error) {
      if (!isDisposed()) reportError(error);
    }
  };
}

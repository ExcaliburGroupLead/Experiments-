// Node supplies Web Crypto in tests. Expo installs its own secure provider at launch.
let random = () => globalThis.crypto.randomUUID() as string
export function setUuidProvider(provider: () => string) {
  random = provider
}
export const newId = () => random()

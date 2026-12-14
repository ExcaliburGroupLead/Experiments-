import { openDatabaseSync } from 'expo-sqlite'
import { connect } from '../lib/device'
let db: ReturnType<typeof connect> | undefined
export function device() {
  return (db ??= connect(
    openDatabaseSync(
      process.env.EXPO_PUBLIC_SUMMIT_SANDBOX === '1' ? 'summit-challenge-pilot.db' : 'summit-habits-v1.db',
    ),
  ))
}

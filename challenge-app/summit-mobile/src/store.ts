import { openDatabaseSync } from 'expo-sqlite'
import { connect } from '../lib/device'
let db: ReturnType<typeof connect> | undefined
export function device() {
  return (db ??= connect(openDatabaseSync('summit-habits-v1.db')))
}

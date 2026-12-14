export type Metric = 'steps' | 'workouts'
export type Workout = {
  id: string
  startMs: number
  endMs: number
  durationSec: number
  indoor: boolean | null
}

export interface HealthPort {
  available(): Promise<boolean>
  request(metric: Metric): Promise<void>
  steps(startMs: number, endMs: number): Promise<number | null>
  workouts(startMs: number, endMs: number): Promise<Workout[]>
}

/** Only a contract for synthetic tests. No native module is imported or linked. */
export function provider(port: HealthPort | null): HealthPort {
  return (
    port ?? {
      available: async () => false,
      request: async () => {},
      steps: async () => null,
      workouts: async () => [],
    }
  )
}

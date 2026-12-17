import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { ChevronDown, ChevronUp, Minus, Plus, Repeat2 } from 'lucide-react-native'
import { fullDate } from '../lib/model'
import { cadenceLabels, repeatDates, type Cadence } from '../lib/core/series'
import { Choice, S, Tool } from './PlannerUI'
import { C, Field, styles, Txt } from './ui'

export function schedule(start: string, today: string, cadence: Cadence | undefined, count: string) {
  if (!cadence) return { error: '', end: '' }
  if (start < today) return { error: 'Choose today or a future date to start a series.', end: '' }
  if (!/^\d+$/.test(count) || Number(count) < 2 || Number(count) > 365) {
    return { error: 'Choose 2 to 365 occurrences, including the first task.', end: '' }
  }
  try {
    const dates = repeatDates(start, cadence, Number(count))
    return { error: '', end: fullDate(dates[dates.length - 1]) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Check the dates and try again.', end: '' }
  }
}

type Props = {
  cadence: Cadence | undefined
  choose: (value: Cadence | undefined) => void
  count: string
  change: (value: string) => void
  preview: ReturnType<typeof schedule>
}

export function RepeatFields({ cadence, choose, count, change, preview }: Props) {
  const [open, toggle] = useState(false)
  const Chevron = open ? ChevronUp : ChevronDown
  const n = Number(count)
  const valid = Number.isInteger(n) && n >= 2 && n <= 365
  const name = cadence ? cadenceLabels[cadence] : 'Once'
  return (
    <View style={S.stack}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="Repeat"
        accessibilityValue={{ text: name }}
        onPress={() => toggle(!open)}
        style={({ pressed }) => [styles.row, styles.field, pressed && S.pressed]}
      >
        <Repeat2 size={18} color={cadence ? C.acid : C.muted} />
        <Txt bold size={14} style={S.flex}>
          Repeat
        </Txt>
        <Txt size={14} color={cadence ? C.acid : C.muted}>
          {name}
        </Txt>
        <Chevron size={18} color={C.muted} />
      </Pressable>
      {open && (
        <View style={S.wrap}>
          <Choice text="Once" selected={!cadence} onPress={() => choose(undefined)} />
          {(['daily', 'weekdays', 'weekly', 'monthly'] as const).map((value) => (
            <Choice
              key={value}
              text={cadenceLabels[value]}
              selected={cadence === value}
              onPress={() => choose(value)}
            />
          ))}
        </View>
      )}
      {open && cadence && (
        <>
          <View style={[styles.row, { alignItems: 'flex-end' }]}>
            <View style={S.flex}>
              <Field
                label="Occurrences"
                value={count}
                onChangeText={change}
                keyboardType="number-pad"
                placeholder="2–365"
                selectTextOnFocus
              />
            </View>
            <Tool
              label="One fewer occurrence"
              icon={Minus}
              disabled={!valid || n <= 2}
              onPress={() => change(String(n - 1))}
            />
            <Tool
              label="One more occurrence"
              icon={Plus}
              disabled={!valid || n >= 365}
              onPress={() => change(String(n + 1))}
            />
          </View>
          <Txt size={13} color={C.muted}>
            Includes the first task. {cadence === 'monthly' ? 'Shorter months use their last day.' : ''}
          </Txt>
        </>
      )}
      {cadence && (
        <Txt size={14} color={preview.error ? C.red : C.acid} accessibilityLiveRegion="polite">
          {preview.error || n + ' tasks · Last on ' + preview.end}
        </Txt>
      )}
    </View>
  )
}

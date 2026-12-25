import { Alert, Pressable, StyleSheet, View } from 'react-native'
import { Check, type LucideIcon } from 'lucide-react-native'
import { localDay } from '../lib/model'
import { emptyPlanner, plannerError, type Planner } from '../lib/core/planner'
import { savePlanner } from '../lib/core/planning'
import { C, Txt, styles, useSummit } from './ui'

export function usePlanner() {
  const { s, now, update } = useSummit()
  function commit(edit: (p: Planner) => Planner) {
    let issue = ''
    // Re-read the latest planner. Two fast taps must not replace each other.
    const ok = update((before) => {
      if (localDay(before.rollover) !== now) {
        issue = 'The day changed. Check the date and try again.'
        return before
      }
      try {
        const prev = before.planner ?? emptyPlanner()
        const next = edit(prev)
        return next === prev ? before : savePlanner(before, next)
      } catch (error) {
        issue = plannerError(error)
        return before
      }
    })
    if (issue) Alert.alert('Check your plan', issue)
    return ok
  }
  return { plan: s.planner ?? emptyPlanner(), commit }
}

export function hours(time: string) {
  const hour = Number(time.slice(0, 2))
  return (hour % 12 || 12) + time.slice(2) + (hour >= 12 ? ' PM' : ' AM')
}

export function Tool({
  icon: Icon,
  label,
  onPress,
  active = false,
  quiet = false,
  disabled = false,
}: {
  icon: LucideIcon
  label: string
  onPress: () => void
  active?: boolean
  quiet?: boolean
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.circle,
        {
          backgroundColor: active ? C.acid : quiet ? 'transparent' : C.soft,
          opacity: disabled ? 0.38 : pressed ? 0.65 : 1,
        },
      ]}
    >
      <Icon color={active ? C.bg : quiet ? C.muted : C.acid} size={20} />
    </Pressable>
  )
}

export function Choice({
  text,
  selected,
  onPress,
  label,
}: {
  text: string
  selected: boolean
  onPress: () => void
  label?: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label ?? text}
      style={({ pressed }) => [S.chip, selected && { backgroundColor: C.acid }, pressed && S.pressed]}
      onPress={onPress}
    >
      <Txt bold color={selected ? C.bg : C.text} size={14}>
        {text}
      </Txt>
    </Pressable>
  )
}

export function Tick({
  text,
  checked,
  disabled,
  onPress,
}: {
  text: string
  checked: boolean
  disabled: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={text}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.circle,
        { backgroundColor: 'transparent', opacity: disabled ? 0.36 : pressed ? 0.65 : 1 },
      ]}
    >
      <View style={[S.tick, checked && { backgroundColor: C.acid, borderColor: C.acid }]}>
        {checked && <Check color={C.bg} size={16} strokeWidth={2.6} />}
      </View>
    </Pressable>
  )
}

export const S = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  stack: { gap: 9 },
  tight: { gap: 3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: {
    maxWidth: '100%',
    minHeight: 44,
    paddingVertical: 9,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: C.soft,
  },
  pressed: { opacity: 0.68 },
  tick: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#747780',
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: C.line, paddingTop: 12 },
  done: { textDecorationLine: 'line-through', color: C.muted },
  edge: { marginHorizontal: -9, gap: 4 },
  eyebrow: { letterSpacing: 1.25 },
  centered: { textAlign: 'center' },
})

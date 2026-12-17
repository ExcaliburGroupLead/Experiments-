import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { ChevronDown, ChevronRight, ChevronUp } from 'lucide-react-native'
import { fullDate, label } from '../lib/model'
import { taskCount, type AgendaMonth } from '../lib/core/agenda'
import { C, Card, styles, Txt, useSummit } from './ui'

export function AgendaMark() {
  return <View style={css.dot} />
}

export function Agenda({ agenda }: { agenda: AgendaMonth }) {
  const { show } = useSummit()
  const [expanded, expand] = useState(false)
  if (!agenda.total) return null
  const Chevron = expanded ? ChevronUp : ChevronDown
  return (
    <Card style={{ gap: 6 }}>
      <View style={[styles.line, css.heading]}>
        <Txt size={18} bold>
          Task agenda
        </Txt>
        <Txt size={14} bold color={C.acid}>
          {agenda.done} / {agenda.total} done
        </Txt>
      </View>
      {(expanded ? agenda.dates : agenda.preview).map((row) => (
        <Pressable
          key={row.day}
          accessibilityRole="button"
          accessibilityLabel={[fullDate(row.day), row.title, row.detail, taskCount(row)].join(', ')}
          accessibilityHint="Open daily plan"
          onPress={() => show({ type: 'planner', day: row.day })}
          style={({ pressed }) => [styles.row, css.row, pressed && css.active]}
        >
          <View style={css.date}>
            <Txt size={11} color={C.muted}>
              {label(row.day, { weekday: 'short' })}
            </Txt>
            <Txt size={17} bold color={row.done === row.total ? C.acid : C.text}>
              {Number(row.day.slice(-2))}
            </Txt>
          </View>
          <View style={css.body}>
            <Txt size={15} bold numberOfLines={1}>
              {row.title}
            </Txt>
            <Txt size={13} color={C.muted}>
              {row.detail}
            </Txt>
          </View>
          <Txt size={14} bold color={row.done === row.total ? C.acid : C.muted}>
            {row.done}/{row.total}
          </Txt>
          <ChevronRight size={16} color={C.muted} />
        </Pressable>
      ))}
      {agenda.dates.length > agenda.preview.length && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => expand(!expanded)}
          style={({ pressed }) => [styles.row, css.more, pressed && css.active]}
        >
          <Txt size={14} bold color={C.acid}>
            {expanded ? 'Show fewer dates' : 'Show all ' + agenda.dates.length + ' dates'}
          </Txt>
          <Chevron size={16} color={C.acid} />
        </Pressable>
      )}
    </Card>
  )
}

const css = StyleSheet.create({
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#b59afe' },
  heading: { flexWrap: 'wrap', paddingBottom: 5 },
  row: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6, minHeight: 57, gap: 8 },
  date: {
    minWidth: 40,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: C.soft,
  },
  body: { flex: 1, minWidth: 0, gap: 3 },
  active: { opacity: 0.65 },
  more: { justifyContent: 'center', minHeight: 44 },
})

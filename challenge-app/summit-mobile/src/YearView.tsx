import { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Grid3x3 } from 'lucide-react-native'
import { addDays, mondayOf } from '../lib/dates'
import { label, range } from '../lib/model'
import {
  marks,
  visitLabel,
  weekCaption,
  yearGrid,
  yearTracks,
  type Mark,
  type YearTrack,
} from '../lib/core/year'
import { Button, C, Card, Display, styles, Txt, useSummit } from './ui'

const pitch = 15
const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function YearView() {
  const [open, set] = useState(false)
  const Arrow = open ? ChevronUp : ChevronDown
  return (
    <Card style={{ gap: open ? 14 : 0 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.line}
        onPress={() => set(!open)}
      >
        <Grid3x3 size={21} color={C.acid} />
        <View style={css.fill}>
          <Txt bold size={18}>
            Habit history
          </Txt>
          <Txt size={13} color={C.muted}>
            365-day grid and weekly check-ins
          </Txt>
        </View>
        <Arrow color={C.muted} size={20} />
      </Pressable>
      {open && <YearDetail />}
    </Card>
  )
}

function YearDetail() {
  const { s, now } = useSummit()
  const tracks = useMemo(() => yearTracks(s, now), [s, now])
  const [chosen, choose] = useState('')
  const [picker, pick] = useState(false)
  const [more, expand] = useState(false)
  const [inspect, setWeek] = useState('')
  const monday = mondayOf(now)
  const track = tracks.find((t) => t.id === chosen) ?? tracks[0]
  const grid = useMemo(() => (track ? yearGrid(track, now) : null), [track, now])
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const [width, measure] = useState(0)
  const [zoom, setZoom] = useState(false)
  const fit = !zoom && width > 0 && width < 53 * pitch
  const column = fit ? width / 53 : pitch
  const rowHeight = fit ? Math.max(10, column) : pitch
  const focus = grid?.weeks.findIndex((w) => w.monday === inspect) ?? -1
  const index = focus < 0 ? 52 : focus
  useEffect(() => {
    if (width)
      scroll.current?.scrollTo({ x: fit ? 0 : Math.max(0, index * pitch - width / 2), animated: false })
  }, [index, width, fit])
  if (!grid || !track)
    return <Txt color={C.muted}>Add a habit or start a challenge in Goals to see your year.</Txt>
  const mondayShown = grid.weeks[index].monday
  const selected = [track, ...tracks.filter((t) => t !== track)]
  const rows = more ? selected : selected.slice(0, 4)
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Choose a habit. ' + track.group + ', ' + track.title}
        accessibilityState={{ expanded: picker }}
        style={[styles.line, css.picker]}
        onPress={() => pick(!picker)}
      >
        <View style={css.fill}>
          <Txt color={C.acid} bold size={13}>
            {track.group}
          </Txt>
          <Txt bold size={16}>
            {track.title}
          </Txt>
        </View>
        <ChevronDown size={18} color={C.text} />
      </Pressable>
      {picker && (
        <View style={css.options}>
          {tracks.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: t === track }}
              style={css.option}
              onPress={() => {
                choose(t.id)
                pick(false)
              }}
            >
              <Txt color={C.muted} size={12}>
                {t.group}
              </Txt>
              <Txt size={15} color={t === track ? C.acid : C.text} bold={t === track}>
                {t.title}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}
      <View style={styles.row}>
        <Display size={42} style={{ color: C.acid }}>
          {grid.done}
        </Display>
        <View style={css.fill}>
          <Txt size={15} bold>
            Days met
          </Txt>
          <Txt color={C.muted} size={13}>
            {label(grid.start, { month: 'short', day: 'numeric', year: 'numeric' })} – today
          </Txt>
        </View>
        {width > 0 && width < 53 * pitch && (
          <Pressable accessibilityRole="button" onPress={() => setZoom(!zoom)} style={css.zoom}>
            <Txt bold color={C.acid} size={13}>
              {zoom ? 'Full year' : 'Zoom in'}
            </Txt>
          </Pressable>
        )}
      </View>
      <View style={[styles.row, { gap: 5 }]}>
        <View style={{ paddingTop: 22, width: 16 }}>
          {days.map((d, i) => (
            <View key={i} style={[css.line, { height: rowHeight }]}>
              <Txt size={10} maxFontSizeMultiplier={1.2} color={C.muted}>
                {i % 2 === 0 ? d : ''}
              </Txt>
            </View>
          ))}
        </View>
        <ScrollView
          horizontal
          ref={scroll}
          style={css.fill}
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => measure(e.nativeEvent.layout.width)}
        >
          {grid.weeks.map((w, i) => (
            <Pressable
              key={w.monday}
              accessibilityRole="button"
              accessibilityLabel={'Inspect ' + weekCaption(w.monday)}
              accessibilityState={{ selected: index === i }}
              onPress={() => setWeek(w.monday)}
              style={[css.week, { width: column }, i === index && css.selected]}
            >
              <View pointerEvents="none" style={[css.month, !fit && i >= 51 && css.lastMonth]}>
                {w.month ? (
                  <Txt maxFontSizeMultiplier={1.25} color={C.muted} size={11}>
                    {fit ? w.month.slice(0, 1) : w.month}
                  </Txt>
                ) : null}
              </View>
              {w.days.map((m, j) => (
                <View
                  key={j}
                  style={[
                    css.dot,
                    fit && { width: column - 1.4, height: rowHeight - 1.4, margin: 0.7, borderRadius: 1 },
                    { backgroundColor: m ? marks[m].color : 'transparent' },
                  ]}
                />
              ))}
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <View style={css.legend}>
        {grid.legend.map((m) => (
          <View key={m} style={[styles.row, { gap: 5 }]}>
            <View style={[css.dot, { margin: 0, backgroundColor: marks[m].color }]} />
            <Txt color={C.muted} size={12}>
              {marks[m].label}
            </Txt>
          </View>
        ))}
      </View>
      <Txt color={C.muted} size={14}>
        {grid.trend}
      </Txt>
      <View style={[styles.line, css.rule]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous week"
          disabled={!index}
          style={styles.circle}
          onPress={() => setWeek(grid.weeks[index - 1].monday)}
        >
          <ChevronLeft size={20} color={index ? C.text : C.line} />
        </Pressable>
        <Txt bold style={{ flex: 1, textAlign: 'center' }} size={14}>
          {weekCaption(mondayShown)}
        </Txt>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next week"
          disabled={index === 52}
          style={styles.circle}
          onPress={() => setWeek(grid.weeks[index + 1].monday)}
        >
          <ChevronRight size={20} color={index < 52 ? C.text : C.line} />
        </Pressable>
      </View>
      {mondayShown !== monday && <Button variant="link" title="This week" onPress={() => setWeek('')} />}
      <Txt color={C.muted} size={13}>
        Select a week in the grid, then tap a day below to open its log.
      </Txt>
      {rows.map((row, i) => (
        <Week
          key={row.id}
          track={row}
          focus={i === 0}
          monday={mondayShown}
          start={grid.start}
          now={now}
          choose={choose}
        />
      ))}
      {tracks.length > 4 && (
        <Button
          variant="secondary"
          title={more ? 'Show fewer' : 'See all ' + tracks.length + ' habits and tasks'}
          onPress={() => expand(!more)}
        />
      )}
    </>
  )
}
function Week({
  track,
  focus,
  monday,
  start,
  now,
  choose,
}: {
  track: YearTrack
  focus: boolean
  monday: string
  start: string
  now: string
  choose: (id: string) => void
}) {
  const { pick } = useSummit()
  return (
    <View style={{ gap: 5 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: focus }}
        onPress={() => choose(track.id)}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Txt size={12} color={C.muted}>
          {track.group}
        </Txt>
        <Txt size={15} bold color={focus ? C.acid : C.text}>
          {track.title}
        </Txt>
      </Pressable>
      <View style={[styles.row, { gap: 3 }]}>
        {range(7).map((i) => {
          const day = addDays(monday, i)
          const v = track.at(day)
          const disabled = day < start
          const color = markColor(v.mark)
          const title = visitLabel(track, v)
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={title}
              key={day}
              onPress={() => pick(day)}
              disabled={disabled}
              style={[
                css.day,
                {
                  borderColor: now === day ? C.text : 'transparent',
                  opacity: disabled ? 0.22 : 1,
                  backgroundColor: color + '16',
                },
              ]}
            >
              <Txt color={C.muted} size={11}>
                {days[i]}
              </Txt>
              <Txt color={C.text} size={13} bold>
                {Number(day.slice(-2))}
              </Txt>
              <Txt color={color} size={15} bold>
                {disabled ? '' : marks[v.mark].symbol}
              </Txt>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
function markColor(m: Mark) {
  return ['off', 'unknown', 'future', 'flex'].includes(m) ? C.muted : marks[m].color
}
const css = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  picker: { backgroundColor: C.soft, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 11 },
  options: { borderColor: C.line, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12 },
  option: {
    minHeight: 48,
    paddingVertical: 8,
    borderBottomColor: C.line,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  line: { height: pitch, justifyContent: 'center' },
  zoom: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  week: { width: pitch, borderRadius: 4 },
  selected: { backgroundColor: '#ffffff40' },
  month: { width: 44, height: 22, justifyContent: 'center' },
  lastMonth: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  dot: { width: pitch - 3, height: pitch - 3, borderRadius: 3, margin: 1.5 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 6 },
  rule: { paddingTop: 12, borderTopWidth: 1, borderColor: C.line },
  day: {
    flex: 1,
    minHeight: 58,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    gap: 1,
    paddingVertical: 4,
  },
})

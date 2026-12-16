import React, { useState } from 'react'
import { Pressable, View, Alert } from 'react-native'
import { ChevronRight, NotebookPen } from 'lucide-react-native'
import { useSummit, styles, Txt, Card, C, Field, DayField, Button } from './ui'
import { type Habit, fullDate, label } from '../lib/model'
import { pageName, type Page } from '../lib/core/notebook'
import { useNotebook } from '../lib/core/useNotebook'
import { resting, useRest, restLabel } from '../lib/core/useRest'
import { milestones } from '../lib/core/planning'
import { recapLines } from '../lib/core/recap'

export function NotesCard() {
  const { pilot, show, s } = useSummit()
  if (!pilot) return null
  const n = s.pages?.length ?? 0
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open notebook"
      style={[styles.card, styles.row]}
      onPress={() => show({ type: 'notebook' })}
    >
      <NotebookPen size={22} color={C.acid} />
      <View style={{ flex: 1, gap: 3 }}>
        <Txt bold>Notebook</Txt>
        <Txt size={14} color={C.muted}>
          {n
            ? n + ' page' + (n === 1 ? '' : 's') + ' · ' + pageName(s.pages![0])
            : 'Keep ideas and plans together.'}
        </Txt>
      </View>
      <ChevronRight size={20} color={C.muted} />
    </Pressable>
  )
}
export function Notebook({ top }: { top: () => void }) {
  const { s, update, now } = useSummit()
  const n = useNotebook(s, update, now),
    p = n.draft
  const select = (page?: Page) => {
    n.select(page)
    top()
  }
  const add = (id?: string) => {
    n.start(id)
    top()
  }
  const row = (v: Page) => (
    <Pressable
      key={v.id}
      accessibilityRole="button"
      onPress={() => select(v)}
      style={[styles.card, styles.row, { marginLeft: v.parent && !p ? 20 : 0, padding: 13 }]}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Txt bold>{pageName(v)}</Txt>
        <Txt size={13} color={C.muted}>
          {v.parent ? 'Subpage · ' : ''}
          {fullDate(v.updated)}
        </Txt>
      </View>
      <ChevronRight color={C.muted} size={18} />
    </Pressable>
  )
  if (!p)
    return (
      <>
        <Button title="New page" onPress={() => add()} />
        {s.version === 3 && (
          <Txt size={14} color={C.muted}>
            Typing on a new page saves it in the upgraded preview.
          </Txt>
        )}
        {s.pages?.length ? (
          <Field label="Search pages" value={n.q} onChangeText={n.search} placeholder="Title or page text" />
        ) : null}
        {n.results.map(row)}
        {!n.results.length && (
          <Txt color={C.muted}>
            {n.q ? 'No matching pages.' : 'Start a page for a project. Add subpages for the details.'}
          </Txt>
        )}
      </>
    )
  return (
    <>
      <Button
        variant="link"
        title={n.parent ? 'Back to ' + pageName(n.parent) : 'All pages'}
        disabled={!!n.error}
        onPress={() => select(n.parent)}
      />
      <Field
        label="Page title"
        value={p.title}
        placeholder="Untitled page"
        autoFocus={!p.revision}
        maxLength={100}
        onChangeText={(title) => n.edit({ title })}
      />
      <Field
        label="Page text"
        multiline
        maxLength={12000}
        value={p.body}
        textAlignVertical="top"
        style={{ minHeight: 200 }}
        placeholder="Write here…"
        onChangeText={(body) => n.edit({ body })}
      />
      {n.error ? (
        <>
          <Txt color={C.red}>{n.error}</Txt>
          <Button title="Retry save" onPress={() => n.edit({})} />
        </>
      ) : (
        <Txt color={C.muted} size={13}>
          {p.revision ? 'Saved on this device' : 'Saves as you type'}
        </Txt>
      )}
      {p.revision > 0 && !p.parent && !n.error && (
        <>
          <Button title="Add subpage" variant="secondary" onPress={() => add(p.id)} />
          {n.children.map(row)}
        </>
      )}
      {p.revision > 0 &&
        !n.error &&
        (n.children.length ? (
          <Txt size={14} color={C.muted}>
            Delete subpages first to remove this page.
          </Txt>
        ) : (
          <Button
            variant="danger"
            title="Delete page"
            onPress={() =>
              Alert.alert('Delete this page?', pageName(p), [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => {
                    n.remove()
                    top()
                  },
                },
              ])
            }
          />
        ))}
    </>
  )
}
export function Milestones({ h }: { h: Habit }) {
  const { pilot, s, now, show } = useSummit()
  if (!pilot || h.archived) return null
  const { done, count, next } = milestones(s, h.id)
  return (
    <Card>
      <View style={styles.line}>
        <Txt bold>Milestones</Txt>
        <Txt color={C.acid} bold>
          {done} / {count}
        </Txt>
      </View>
      <Txt size={14} color={C.muted}>
        {next
          ? label(next.day) + ' · ' + next.title
          : count
            ? 'All milestones complete.'
            : 'Plan steps toward this goal. Goal totals are tracked separately.'}
      </Txt>
      <Button
        title="Add milestone"
        variant="secondary"
        onPress={() => show({ type: 'planner', goalId: h.id, day: now < h.start ? h.start : now })}
      />
    </Card>
  )
}
export function RestLink({ h }: { h: Habit }) {
  const { pilot } = useSummit()
  const [expanded, toggle] = useState(false)
  if (!pilot || h.archived || h.kind === 'total') return null
  return (
    <>
      <Button
        variant="secondary"
        title={expanded ? 'Hide rest days' : 'Plan a rest day'}
        onPress={() => toggle(!expanded)}
      />
      {expanded && (
        <Card>
          <RestSettings id={h.id} />
        </Card>
      )}
    </>
  )
}
export function RestStrip() {
  const { pilot, s, day, show } = useSummit()
  if (!pilot) return null
  return (
    <>
      {resting(s, day).map((h) => (
        <Button
          key={h.id}
          title={restLabel(h)}
          variant="secondary"
          onPress={() => show({ type: 'break', id: h.id })}
        />
      ))}
    </>
  )
}
export function RestSettings({ id }: { id: string }) {
  const { s, day, now, update, toast } = useSummit()
  const r = useRest(s, id, day, now, update)
  if (!r.h) return null
  return (
    <>
      <Txt bold>{r.h.title}</Txt>
      <Txt size={14} color={C.muted}>
        A rest day preserves your streak for this habit. It saves immediately and leaves 75 Hard unchanged.
      </Txt>
      {(!r.h.end || r.h.end >= r.min) && (
        <>
          <DayField label="Rest date" value={r.date} min={r.min} max={r.h.end} onChange={r.choose} />
          {r.reason ? (
            <Txt size={14} color={C.muted}>
              {r.reason}
            </Txt>
          ) : null}
          <Button
            title="Schedule rest"
            disabled={!!r.reason}
            onPress={() => {
              if (r.change(r.date, true)) toast('Rest day planned')
            }}
          />
        </>
      )}
      {!!r.error && <Txt color={C.red}>{r.error}</Txt>}
      {r.planned.map((d) => (
        <Button
          key={d}
          variant="link"
          title={'Remove rest · ' + fullDate(d)}
          onPress={() => {
            if (r.change(d, false)) toast('Rest day removed')
          }}
        />
      ))}
    </>
  )
}
export function Recap() {
  const { s, now, pilot } = useSummit()
  if (!pilot) return null
  const r = recapLines(s, now)
  return (
    <Card>
      <View style={styles.line}>
        <Txt bold size={19}>
          Last 7 days
        </Txt>
        <Txt color={C.muted} size={13}>
          {label(r.start)} – {label(now)}
        </Txt>
      </View>
      <View style={styles.line}>
        {['Tasks', 'Focus', 'Rating'].map((name, i) => (
          <View key={name} style={{ flex: 1, gap: 5 }}>
            <Txt color={C.muted} size={13}>
              {name}
            </Txt>
            <Txt bold color={C.acid} size={18}>
              {r.stats[i]}
            </Txt>
            <Txt size={14} color={C.muted}>
              {r.prior[i]}
            </Txt>
          </View>
        ))}
      </View>
      <Txt color={C.muted} size={13}>
        Lower row · previous 7 days
      </Txt>
      <View style={{ borderTopColor: C.line, borderTopWidth: 1, paddingTop: 12 }}>
        <Txt size={14} style={{ lineHeight: 21 }}>
          {r.pattern}
        </Txt>
      </View>
    </Card>
  )
}

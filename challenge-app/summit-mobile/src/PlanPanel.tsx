import { useMemo, useState } from 'react'
import { Alert, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import { Archive, Check, ChevronDown, ChevronUp, Link2, Minus, Plus } from 'lucide-react-native'
import { fmt, label } from '../lib/model'
import { logEntry, markMiss, panels, retire } from '../lib/core/tracker'
import { Button, C, Card, Field, Txt, styles, useSummit } from './ui'

type Panel = ReturnType<typeof panels>[number]
type Row = Panel['rows'][number]

function PlanHeader({ panel, compact = false }: { panel: Panel; compact?: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <Txt bold size={13} color={panel.archived ? C.muted : C.acid}>
        {panel.status}
      </Txt>
      <Txt bold size={20}>
        {panel.attempt.plan.title}
      </Txt>
      {!compact && (
        <Txt size={14} color={C.muted}>
          {panel.progress}
        </Txt>
      )}
    </View>
  )
}

function GoalCard({ panel }: { panel: Panel }) {
  const { now, show, update, pick, toast } = useSummit()
  const { attempt, archived, reviewDay } = panel
  const { start, lastDay, plan } = attempt
  const archive = () =>
    Alert.alert(
      'Archive this challenge?',
      plan.title + ' will stop accepting new check-ins. Your previous entries stay in your history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: () => {
            if (update((s) => retire(s, attempt.id, now))) toast('Challenge archived')
          },
        },
      ],
    )
  return (
    <Card>
      <PlanHeader panel={panel} />
      <Txt size={14} color={C.muted}>
        {label(start)} – {label(lastDay, { year: 'numeric', month: 'short', day: 'numeric' })} ·{' '}
        {plan.miss === 'restart' ? 'Strict' : 'Flexible'}
      </Txt>
      {reviewDay && !archived && (
        <Button title={'Review ' + label(reviewDay)} variant="secondary" onPress={() => pick(reviewDay)} />
      )}
      <View style={[styles.row, css.wrap, css.divider]}>
        {!archived && (
          <Button
            variant="link"
            title={start > now ? 'Preview' : lastDay < now ? 'Last day' : 'Today'}
            onPress={() => pick(start > now ? start : lastDay < now ? lastDay : now)}
          />
        )}
        <Button variant="link" title="Make a copy" onPress={() => show({ type: 'builder', draft: plan })} />
        {!archived && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Archive ' + plan.title}
            onPress={archive}
            style={({ pressed }) => [styles.circle, pressed && css.pressed]}
          >
            <Archive color={C.muted} size={19} />
          </Pressable>
        )}
      </View>
    </Card>
  )
}

function Editor({ row, id, close }: { row: Row; id: string; close: () => void }) {
  const { update, day, now, toast } = useSummit()
  const { task, options, amount, source, canMiss, missed } = row
  const [qty, setQty] = useState(amount ? String(amount) : '')
  const [links, setLinks] = useState(() => options.filter((o) => o.selected).map((o) => o.key))
  const check = task.kind === 'check'
  const number = qty.trim().replace(',', '.')
  const next = check ? 1 : Number(number)
  const valid = check || (/^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(number) && next > 0 && next <= 1e12)
  const invalidOutdoor = links.some((k) => k.startsWith('outdoor:')) && next < 45
  function save(n: number, keys: string[]) {
    Keyboard.dismiss()
    if (update((s) => logEntry(s, id, task.id, day, n, keys, now))) {
      close()
      toast(
        !n ? 'Credit removed' : keys.length ? 'Saved to ' + (keys.length + 1) + ' places' : 'Progress saved',
      )
    }
  }
  function remove() {
    if (source) return save(0, [])
    const destinations = options.filter((o) => o.selected)
    if (!destinations.length) return save(0, [])
    const message = destinations.some((o) => o.key.startsWith('task:'))
      ? 'The first linked challenge keeps the entry and its other credits.'
      : 'This will also remove the following credits.'
    Alert.alert('Remove from this task?', message + '\n\n' + destinations.map((o) => o.title).join('\n'), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => save(0, []) },
    ])
  }
  function toggleMiss() {
    if (update((s) => markMiss(s, id, task.id, day, now))) {
      close()
      toast(missed ? 'Miss reopened for review' : 'Miss recorded')
    }
  }
  return (
    <View style={{ gap: 10, paddingBottom: 8 }}>
      {source ? (
        <>
          <Txt size={14} color={C.muted}>
            Edit the entry in {source} to change the amount everywhere. Unlinking here only removes this
            credit.
          </Txt>
          <Button variant="secondary" title="Unlink" onPress={remove} />
        </>
      ) : (
        !missed && (
          <>
            {!check && (
              <>
                <Field
                  label={'Total on ' + label(day) + ' (' + task.unit + ')'}
                  keyboardType="decimal-pad"
                  value={qty}
                  onChangeText={setQty}
                  maxLength={17}
                  placeholder={'Target · ' + fmt(task.target)}
                  selectTextOnFocus
                />
                {!!qty && !valid && (
                  <Txt size={14} color={C.red}>
                    Enter a positive amount with up to three decimal places.
                  </Txt>
                )}
              </>
            )}
            {options.length > 0 && (
              <View style={css.options}>
                <View style={styles.row}>
                  <Link2 size={16} color={C.acid} />
                  <Txt bold size={15} style={css.flex}>
                    Also count toward
                  </Txt>
                </View>
                <Txt color={C.muted} size={13}>
                  Saving updates all selected credits. Deselect one to unlink it.
                </Txt>
                {options.map((o) => {
                  const checked = links.includes(o.key)
                  const tooShort = o.key.startsWith('outdoor:') && (!valid || next < 45)
                  const disabled = tooShort && !checked
                  return (
                    <Pressable
                      key={o.key}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled }}
                      disabled={disabled}
                      onPress={() =>
                        setLinks((current) =>
                          current.includes(o.key) ? current.filter((k) => k !== o.key) : [...current, o.key],
                        )
                      }
                      style={({ pressed }) => [css.option, pressed && css.pressed]}
                    >
                      <View style={[css.check, checked && css.checked]}>
                        {checked && <Check size={15} strokeWidth={3} color={C.bg} />}
                      </View>
                      <View style={css.flex}>
                        <Txt size={14} color={disabled ? C.muted : C.text}>
                          {o.title}
                        </Txt>
                        {tooShort && (
                          <Txt size={13} color={checked ? C.red : C.muted}>
                            {checked ? 'Unlink before saving under 45 minutes.' : 'Requires 45 minutes.'}
                          </Txt>
                        )}
                      </View>
                    </Pressable>
                  )
                })}
              </View>
            )}
            <Button
              title={check && !amount ? 'Mark complete' : amount ? 'Save changes' : 'Save progress'}
              disabled={!valid || invalidOutdoor}
              onPress={() => save(next, links)}
            />
            {amount > 0 && <Button title="Remove from this task" variant="secondary" onPress={remove} />}
          </>
        )
      )}
      {canMiss && (
        <Button
          variant={missed ? 'secondary' : 'link'}
          title={missed ? 'Undo missed task' : 'I missed it'}
          onPress={() =>
            missed
              ? toggleMiss()
              : Alert.alert(
                  'Confirm a miss?',
                  'This strict challenge will need a fresh attempt. Your records stay intact.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Confirm miss', onPress: toggleMiss },
                  ],
                )
          }
        />
      )}
    </View>
  )
}

function TodayCard({ panel }: { panel: Panel }) {
  const { day, now, pick } = useSummit()
  const { attempt, archived, reviewDay, rows } = panel
  const [opened, expand] = useState('')
  const locked = archived || day > now
  return (
    <Card>
      <PlanHeader panel={panel} compact />
      {!rows.length && (
        <Txt color={C.muted} size={14}>
          No task scheduled for this day
        </Txt>
      )}
      {rows.map((row) => {
        const { task, amount, missed, options, source } = row
        const full = amount >= task.target && !missed
        const active = !locked && opened === task.id
        const Arrow = active ? ChevronUp : ChevronDown
        const linked = options.filter((o) => o.selected)
        const summary =
          task.kind === 'check'
            ? full
              ? 'Complete'
              : 'Check-in'
            : fmt(amount) + ' / ' + fmt(task.target) + ' ' + task.unit
        return (
          <View key={task.id} style={[css.divider, { gap: 10 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: active, disabled: locked }}
              disabled={locked}
              onPress={() => expand(active ? '' : task.id)}
              style={({ pressed }) => [styles.row, { minHeight: 48 }, pressed && css.pressed]}
            >
              <View style={[css.check, full && css.checked, missed && css.missed]}>
                {full ? (
                  <Check size={16} color={C.bg} strokeWidth={3} />
                ) : missed ? (
                  <Minus size={16} color={C.red} />
                ) : null}
              </View>
              <View style={[css.flex, { gap: 3 }]}>
                <Txt bold color={full ? C.muted : C.text}>
                  {task.title}
                  {task.required ? '' : ' · Optional'}
                </Txt>
                <Txt size={14} color={missed ? C.red : full ? C.acid : C.muted}>
                  {missed ? 'Miss confirmed · ' : row.canMiss ? 'Review · ' : ''}
                  {summary}
                </Txt>
                {task.schedule.kind === 'quota' && (
                  <Txt size={13} color={C.muted}>
                    {row.detail}
                  </Txt>
                )}
                {!!source && (
                  <Txt size={13} color={C.muted}>
                    From {source}
                  </Txt>
                )}
                {!source && linked.length > 0 && (
                  <Txt size={13} color={C.muted}>
                    {'Linked to ' +
                      linked.length +
                      (linked.length === 1 ? ' other target' : ' other targets')}
                  </Txt>
                )}
              </View>
              {!locked && <Arrow size={17} color={C.muted} />}
            </Pressable>
            {active && (
              <Editor
                key={JSON.stringify([day, amount, source, missed, options])}
                row={row}
                id={attempt.id}
                close={() => expand('')}
              />
            )}
          </View>
        )
      })}
      {reviewDay && !locked && reviewDay !== day && (
        <Button title={'Review ' + label(reviewDay)} variant="secondary" onPress={() => pick(reviewDay)} />
      )}
    </Card>
  )
}

export function PlanPanel({ mode }: { mode: 'today' | 'goals' }) {
  const { s, pilot, day, now, show } = useSummit()
  const [showArchive, toggle] = useState(false)
  const date = mode === 'today' ? day : now
  const list = useMemo(() => (pilot ? panels(s, date, now) : []), [s, pilot, date, now])
  if (!pilot) return null
  if (mode === 'today')
    return (
      <>
        {list
          .filter((p) => p.active)
          .map((panel) => (
            <TodayCard key={panel.attempt.id + ':' + day} panel={panel} />
          ))}
      </>
    )
  const archive = list.filter((p) => p.archived)
  const Chevron = showArchive ? ChevronUp : ChevronDown
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => show({ type: 'builder' })}
        style={({ pressed }) => [styles.card, styles.row, css.build, pressed && css.pressed]}
      >
        <View style={[css.flex, { gap: 4 }]}>
          <Txt bold size={19}>
            Build a challenge
          </Txt>
          <Txt size={14} color={C.muted}>
            Try a template or set your own rules.
          </Txt>
        </View>
        <View style={[styles.circle, { backgroundColor: C.acid }]}>
          <Plus size={23} color={C.bg} />
        </View>
      </Pressable>
      {list
        .filter((p) => !p.archived)
        .map((panel) => (
          <GoalCard key={panel.attempt.id} panel={panel} />
        ))}
      {archive.length > 0 && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showArchive }}
            onPress={() => toggle(!showArchive)}
            style={[styles.row, { minHeight: 44 }]}
          >
            <Txt color={C.muted} bold style={css.flex}>
              Archived challenges · {archive.length}
            </Txt>
            <Chevron size={18} color={C.muted} />
          </Pressable>
          {showArchive && archive.map((panel) => <GoalCard key={panel.attempt.id} panel={panel} />)}
        </>
      )}
    </>
  )
}

const css = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  wrap: { flexWrap: 'wrap', justifyContent: 'space-between', gap: 4 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, paddingTop: 10 },
  check: {
    height: 24,
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#6b6e75',
  },
  checked: { backgroundColor: C.acid, borderColor: C.acid },
  missed: { backgroundColor: C.red + '19', borderColor: C.red },
  options: { gap: 5, borderRadius: 12, padding: 12, backgroundColor: C.bg },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingVertical: 6 },
  pressed: { opacity: 0.75 },
  build: { borderColor: C.acid + '55', backgroundColor: C.acid + '0c' },
})

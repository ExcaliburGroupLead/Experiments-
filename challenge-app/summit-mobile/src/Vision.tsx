import { useState } from 'react'
import { Alert, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import { Check, ChevronDown, ChevronRight, Compass, Layers, LockKeyhole } from 'lucide-react-native'
import { uid, fullDate } from '../lib/model'
import { saveVision } from '../lib/core/planning'
import {
  type Vision,
  answerPrompt,
  canSnapshot,
  compareVision,
  emptyVision,
  exercises,
  putWish,
  removeSnapshot,
  removeWish,
  saveSnapshot,
  setCompletion,
  visionSummary,
  suggestedGoal,
} from '../lib/core/vision'
import { Button, Card, C, Field, styles, Txt, useSummit } from './ui'

const sections = ['Guide', 'Bucket list', 'Snapshots'] as const
type Section = (typeof sections)[number]
type Actions = { v: Vision; commit: (next: Vision) => boolean; goal: (text: string) => void }

export function VisionCard() {
  const { s, pilot, show } = useSummit()
  if (!pilot) return null
  const { title } = visionSummary(s.vision ?? emptyVision())
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => show({ type: 'vision' })}
      style={({ pressed }) => [styles.card, styles.row, css.panel, pressed && css.pressed]}
    >
      <View style={css.icon}>
        <Compass size={23} color={C.acid} />
      </View>
      <View style={css.flex}>
        <Txt bold size={19}>
          Vision
        </Txt>
        <Txt color={C.muted} size={14}>
          {title}
        </Txt>
      </View>
      <ChevronRight size={18} color={C.muted} />
    </Pressable>
  )
}

function Guide({ v, commit, goal }: Actions) {
  const [index, go] = useState(() =>
    Math.max(
      0,
      exercises.findIndex((e) => !v.answers[e.key]),
    ),
  )
  const prompt = exercises[index]
  const stored = v.answers[prompt.key]
  const [draft, edit] = useState<{ text: string; was: string }>()
  const text = draft?.text ?? stored
  const dirty = !!draft && draft.text.trim() !== stored
  const stale = dirty && draft?.was !== stored
  function save() {
    if (stale) return
    if (commit(answerPrompt(v, prompt.key, text))) edit(undefined)
  }
  return (
    <>
      <View style={css.rail}>
        {exercises.map((e, i) => (
          <Pressable
            key={e.key}
            accessibilityRole="button"
            accessibilityLabel={e.name + (v.answers[e.key] ? ', answered' : '')}
            accessibilityState={{ selected: i === index, disabled: dirty }}
            disabled={dirty}
            onPress={() => {
              edit(undefined)
              go(i)
            }}
            style={({ pressed }) => [css.step, index === i && css.selected, pressed && css.pressed]}
          >
            {v.answers[e.key] ? (
              <Check size={17} color={C.acid} />
            ) : (
              <Txt bold color={index === i ? C.acid : C.muted}>
                {i + 1}
              </Txt>
            )}
          </Pressable>
        ))}
      </View>
      <Card>
        <Txt color={C.acid} size={13} bold>
          {index + 1} / {exercises.length} · {prompt.name}
        </Txt>
        <Txt bold size={20}>
          {prompt.question}
        </Txt>
        <Field
          label="Your answer"
          placeholder={prompt.example}
          multiline
          maxLength={400}
          value={text}
          onChangeText={(t) => edit({ text: t, was: draft?.was ?? stored })}
        />
        {dirty ? (
          <>
            {stale && (
              <Txt color={C.red}>This answer changed. Discard this edit to see the latest version.</Txt>
            )}
            <Button title={text.trim() ? 'Save answer' : 'Clear answer'} disabled={stale} onPress={save} />
            <Button title="Discard edit" variant="link" onPress={() => edit(undefined)} />
          </>
        ) : (
          <>
            {index + 1 < exercises.length && (
              <Button
                title={stored ? 'Next prompt' : 'Skip for now'}
                variant={stored ? 'primary' : 'secondary'}
                onPress={() => {
                  go(index + 1)
                  edit(undefined)
                }}
              />
            )}
            {!!stored && <Button title="Make a goal" variant="secondary" onPress={() => goal(stored)} />}
          </>
        )}
      </Card>
      <Txt size={14} color={C.muted}>
        Any prompt is optional. A saved answer can become the starting point for a goal.
      </Txt>
    </>
  )
}

function Wish({ v, commit, goal, w }: { w: Vision['wishes'][number] } & Actions) {
  const { now } = useSummit()
  const [open, setOpen] = useState(false)
  const [draft, edit] = useState<{ text: string; was: string }>()
  const done = !!w.completedOn
  const stale = draft && draft.was !== w.title
  return (
    <Card>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={w.title}
          onPress={() => commit(setCompletion(v, w.id, done ? undefined : now))}
          style={({ pressed }) => [styles.row, css.flex, css.touch, pressed && css.pressed]}
        >
          <View style={[css.check, done && css.checked]}>{done && <Check size={17} color={C.bg} />}</View>
          <View style={css.flex}>
            <Txt bold style={done ? css.done : undefined}>
              {w.title}
            </Txt>
            {w.completedOn && (
              <Txt color={C.muted} size={13}>
                Done {fullDate(w.completedOn)}
              </Txt>
            )}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={'Options for ' + w.title}
          onPress={() => setOpen(!open)}
          style={styles.circle}
        >
          {open ? <ChevronDown size={17} color={C.acid} /> : <ChevronRight size={17} color={C.muted} />}
        </Pressable>
      </View>
      {open &&
        (draft ? (
          <>
            <Field
              label="Edit idea"
              value={draft.text}
              maxLength={120}
              onChangeText={(t) => edit({ ...draft, text: t })}
            />
            {stale && (
              <Txt color={C.red}>This idea was edited elsewhere. Cancel to see the newest version.</Txt>
            )}
            <Button
              title="Save idea"
              disabled={stale || !draft.text.trim()}
              onPress={() => {
                if (commit(putWish(v, w.id, draft.text))) edit(undefined)
              }}
            />
            <Button title="Cancel" variant="link" onPress={() => edit(undefined)} />
          </>
        ) : (
          <>
            <Button title="Make a goal" variant="secondary" onPress={() => goal(w.title)} />
            <Button title="Edit idea" variant="link" onPress={() => edit({ text: w.title, was: w.title })} />
            <Button
              title="Remove idea"
              variant="danger"
              onPress={() =>
                Alert.alert('Remove this idea?', 'Saved snapshots and goals will stay intact.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => commit(removeWish(v, w.id)) },
                ])
              }
            />
          </>
        ))}
    </Card>
  )
}

function Bucket(actions: Actions) {
  const [text, edit] = useState('')
  const { v, commit } = actions
  const { total, done } = visionSummary(v)
  const full = total >= 150
  function add() {
    if (!text.trim() || full) return
    if (commit(putWish(v, uid(), text))) edit('')
  }
  return (
    <>
      <Field
        label="Add to your bucket list"
        value={text}
        onChangeText={edit}
        placeholder="See the northern lights"
        maxLength={120}
        returnKeyType="done"
        onSubmitEditing={add}
      />
      <Button title="Add idea" disabled={!text.trim() || full} onPress={add} />
      {full && (
        <Txt color={C.muted} size={14}>
          Remove an idea to make space for another.
        </Txt>
      )}
      {total > 0 && (
        <Txt size={14} color={C.muted}>
          {done} of {total} crossed off · Tap a check to undo
        </Txt>
      )}
      {v.wishes.map((w) => (
        <Wish key={w.id} w={w} {...actions} />
      ))}
    </>
  )
}

function Snapshots({ v, commit }: Actions) {
  const { now } = useSummit()
  const [open, select] = useState('')
  const hasContent = v.wishes.length > 0 || Object.values(v.answers).some(Boolean)
  const full = v.snapshots.length >= 60
  function save() {
    if (commit(saveSnapshot(v, uid(), now))) select('')
  }
  return (
    <>
      <View style={styles.row}>
        <Layers size={20} color={C.acid} />
        <Txt bold size={19} style={css.flex}>
          Keep a dated copy
        </Txt>
      </View>
      <Txt color={C.muted}>
        Compare your saved answers and bucket list with an earlier version. Drafts stay out of snapshots.
      </Txt>
      <Button title="Save snapshot" onPress={save} disabled={full || !canSnapshot(v)} />
      {(full || !canSnapshot(v)) && (
        <Txt size={14} color={C.muted}>
          {full
            ? 'Remove an older snapshot to save another.'
            : hasContent
              ? 'Your latest snapshot is up to date.'
              : 'Save an answer or add an idea first.'}
        </Txt>
      )}
      {v.snapshots.map((snap, i) => {
        const active = snap.id === open
        const { answered, total } = visionSummary(snap)
        const compared = active ? compareVision(snap, v) : null
        return (
          <Card key={snap.id}>
            <Pressable
              style={styles.row}
              accessibilityRole="button"
              accessibilityState={{ expanded: active }}
              onPress={() => select(active ? '' : snap.id)}
            >
              <View style={css.flex}>
                <Txt bold>
                  #{v.snapshots.length - i} · {fullDate(snap.day)}
                </Txt>
                <Txt size={14} color={C.muted}>
                  {answered} {answered === 1 ? 'answer' : 'answers'} · {total}{' '}
                  {total === 1 ? 'idea' : 'ideas'}
                </Txt>
              </View>
              {active ? <ChevronDown size={20} color={C.acid} /> : <ChevronRight size={20} color={C.muted} />}
            </Pressable>
            {compared && (
              <>
                <Txt bold color={C.acid} size={14}>
                  {compared.changed} {compared.changed === 1 ? 'change' : 'changes'} since this snapshot
                </Txt>
                {compared.rows.map((row) => (
                  <View key={row.title + row.id} style={css.entry}>
                    <Txt color={C.muted} size={13}>
                      {row.title}
                    </Txt>
                    <Txt selectable>{row.before || 'Not yet added'}</Txt>
                    {row.before !== row.after && (
                      <Txt color={C.acid} selectable>
                        Now · {row.after || 'Removed'}
                      </Txt>
                    )}
                  </View>
                ))}
                <Button
                  title="Delete snapshot"
                  variant="danger"
                  onPress={() =>
                    Alert.alert(
                      'Delete this snapshot?',
                      'Your current answers and bucket list will stay intact.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => {
                            if (commit(removeSnapshot(v, snap.id))) select('')
                          },
                        },
                      ],
                    )
                  }
                />
              </>
            )}
          </Card>
        )
      })}
    </>
  )
}

export function VisionSheet() {
  const { s, pilot, show, toast, update } = useSummit()
  const v = s.vision ?? emptyVision()
  const [section, choose] = useState<Section>('Guide')
  const [error, fail] = useState('')
  const [bucketVisited, visitBucket] = useState(false)
  if (!pilot) return <Txt>Vision is unavailable in this preview.</Txt>
  function commit(next: Vision) {
    Keyboard.dismiss()
    fail('')
    try {
      const ok = update((current) => (current.vision === s.vision ? saveVision(current, next) : current))
      if (ok) {
        toast('Vision saved')
        return true
      }
    } catch {}
    fail('Couldn’t save. Reopen Vision to check the latest record.')
    return false
  }
  function goal(text: string) {
    show({
      type: 'habit',
      kind: 'total',
      preset: suggestedGoal(text),
    })
  }
  const props = { v, commit, goal }
  return (
    <>
      <View style={css.tabs}>
        {sections.map((name) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: section === name }}
            key={name}
            style={[css.tab, section === name && css.selected]}
            onPress={() => {
              Keyboard.dismiss()
              if (name === 'Bucket list') visitBucket(true)
              choose(name)
              fail('')
            }}
          >
            <Txt size={13} bold color={section === name ? C.acid : C.muted} style={{ textAlign: 'center' }}>
              {name}
            </Txt>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <LockKeyhole size={16} color={C.muted} />
        <Txt color={C.muted} size={13} style={css.flex}>
          {s.version === 3
            ? 'Your first save upgrades this local record and keeps a recovery copy.'
            : 'Private on this device and included in JSON backups.'}
        </Txt>
      </View>
      {!!error && (
        <Txt color={C.red} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      )}
      <View style={section === 'Guide' ? css.section : css.hidden}>
        <Guide {...props} />
      </View>
      {bucketVisited && (
        <View style={section === 'Bucket list' ? css.section : css.hidden}>
          <Bucket {...props} />
        </View>
      )}
      {section === 'Snapshots' && <Snapshots {...props} />}
    </>
  )
}
const css = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 4 },
  section: { gap: 16 },
  hidden: { display: 'none' },
  panel: { borderColor: C.acid + '36' },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.acid + '18',
  },
  tabs: { flexDirection: 'row', gap: 4 },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    padding: 5,
    borderRadius: 12,
    backgroundColor: C.panel,
  },
  rail: { flexDirection: 'row', gap: 6 },
  step: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: C.panel,
  },
  selected: { borderWidth: 1, borderColor: C.acid + '66', backgroundColor: C.acid + '14' },
  touch: { minHeight: 44, flexDirection: 'row' },
  check: {
    width: 25,
    height: 25,
    borderWidth: 1.4,
    borderRadius: 8,
    borderColor: C.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { borderColor: C.acid, backgroundColor: C.acid },
  done: { color: C.muted, textDecorationLine: 'line-through' },
  pressed: { opacity: 0.7 },
  entry: { gap: 6, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
})

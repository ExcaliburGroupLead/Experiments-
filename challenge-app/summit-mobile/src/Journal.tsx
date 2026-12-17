import React, { useEffect, useRef, useState } from 'react'
import { Alert, Image, Linking, Pressable, StyleSheet, View } from 'react-native'
import {
  Annoyed,
  Camera,
  ChevronRight,
  Frown,
  Images,
  Laugh,
  Meh,
  NotebookPen,
  PenLine,
  Smile,
} from 'lucide-react-native'
import * as ImagePicker from 'expo-image-picker'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { File } from 'expo-file-system'
import { fullDate, items, label, localDay, record, historySummary, type State } from '../lib/model'
import { promote } from '../lib/core/archive'
import { NotesCard } from './Extras'
import { useSummit, Button, Card, Field, Txt, C } from './ui'

const moods = [Frown, Annoyed, Meh, Smile, Laugh]
const feeling = ['Rough', 'Low', 'Okay', 'Good', 'Great']
const photoTask = (s: State, id: string) =>
  items(s, id.slice(-10)).find((t) => t.task === 'photo' && t.run?.id === id.slice(0, -11))

export function Journal() {
  const { s, now, pick, show, photos, pilot } = useSummit()
  const [gallery, switchTab] = useState(false)
  const [search, setSearch] = useState('')
  const [count, limit] = useState(12)
  const query = search.trim().toLowerCase()
  const dates = Object.keys(s.journal).sort().reverse()
  const results = dates.filter((date) => {
    const { note, mood, rating } = s.journal[date]
    return [fullDate(date), date, note, feeling[mood - 1], pilot && rating ? rating + '/10' : '']
      .join(' ')
      .toLowerCase()
      .includes(query)
  })
  const ids = Object.keys(photos)
    .filter((id) => s.runs.some((r) => r.id === id.slice(0, -11)))
    .sort((a, b) => b.slice(-10).localeCompare(a.slice(-10)))
  const todayPhoto = items(s, now).find((t) => t.task === 'photo' && !t.run?.archived)?.run
  return (
    <>
      <View style={css.switcher}>
        {['Reflections', 'Photos'].map((title, i) => {
          const selected = gallery === (i === 1)
          return (
            <Pressable
              key={title}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[css.tab, selected && css.active]}
              onPress={() => {
                switchTab(i === 1)
                limit(12)
              }}
            >
              {i === 0 ? (
                <NotebookPen size={16} color={selected ? C.acid : C.muted} />
              ) : (
                <Images size={16} color={selected ? C.acid : C.muted} />
              )}
              <Txt size={14} bold color={selected ? C.text : C.muted}>
                {title}
              </Txt>
            </Pressable>
          )
        })}
      </View>
      {gallery ? (
        <>
          <Card>
            <View style={css.row}>
              <Camera color={C.acid} size={21} />
              <Txt bold>Progress photos</Txt>
            </View>
            <Txt size={14} color={C.muted}>
              Pictures are stored on this device. Include photos in a private backup before you delete the app
              or switch phones.
            </Txt>
            {todayPhoto && (
              <Button
                title={photos[todayPhoto.id + ':' + now] ? 'View today’s photo' : 'Add today’s photo'}
                variant="secondary"
                onPress={() => show({ type: 'photo', photoId: todayPhoto.id + ':' + now })}
              />
            )}
            {!ids.length && !todayPhoto && (
              <Txt size={14} color={C.muted}>
                Add a photo to a 75 Hard checklist to start your gallery.
              </Txt>
            )}
          </Card>
          <View style={css.gallery}>
            {ids.slice(0, count).map((id) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={'View progress photo from ' + fullDate(id.slice(-10))}
                style={css.thumbnail}
                onPress={() => show({ type: 'photo', photoId: id })}
              >
                <Image resizeMode="cover" source={{ uri: photos[id] }} style={css.thumbImage} />
                <Txt size={13} color={C.text}>
                  {label(id.slice(-10))}
                </Txt>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          <NotesCard />
          {!s.journal[now] && !query && (
            <Card>
              <View style={css.row}>
                <PenLine size={20} color={C.acid} />
                <Txt bold>{label(now, { weekday: 'long', month: 'short', day: 'numeric' })}</Txt>
              </View>
              <Txt bold size={23}>
                What worked today?
              </Txt>
              <Txt color={C.muted} size={15}>
                Record a win, a setback or one thing to change tomorrow.
              </Txt>
              <Button title="Write a reflection" onPress={() => show({ type: 'reflection', date: now })} />
            </Card>
          )}
          {dates.length > 0 && (
            <Field
              label="Search journal"
              placeholder={pilot ? 'Note, date, mood or rating' : 'Note, date or mood'}
              value={search}
              onChangeText={(text) => {
                setSearch(text)
                limit(12)
              }}
              returnKeyType="search"
              clearButtonMode="while-editing"
              autoCorrect={false}
            />
          )}
          {query.length > 0 && !results.length && <Txt color={C.muted}>No matching reflections.</Txt>}
          {results.slice(0, count).map((date) => {
            const entry = s.journal[date]
            const Mood = moods[entry.mood - 1] ?? NotebookPen
            const stats = historySummary(s, date)
            return (
              <Card key={date} style={{ gap: 6 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => show({ type: 'reflection', date })}
                  accessibilityLabel={
                    'Open reflection for ' +
                    fullDate(date) +
                    (pilot && entry.rating ? ', rated ' + entry.rating + ' out of 10' : '')
                  }
                  style={{ gap: 10 }}
                >
                  <View style={css.row}>
                    <Mood size={24} color={C.acid} />
                    <View style={css.grow}>
                      <Txt bold>{date === now ? 'Today' : fullDate(date)}</Txt>
                      {entry.mood > 0 && (
                        <Txt color={C.muted} size={14}>
                          {feeling[entry.mood - 1]}
                        </Txt>
                      )}
                    </View>
                    {pilot && entry.rating !== undefined && (
                      <Txt bold color={C.acid} size={15}>
                        {entry.rating}/10
                      </Txt>
                    )}
                    <PenLine size={17} color={C.muted} />
                  </View>
                  {!!entry.note && (
                    <Txt color={C.text} size={15} style={{ lineHeight: 22 }}>
                      {entry.note.length > 260
                        ? Array.from(entry.note).slice(0, 260).join('') + '…'
                        : entry.note}
                    </Txt>
                  )}
                </Pressable>
                <Pressable
                  style={[css.row, css.footer]}
                  accessibilityRole="button"
                  onPress={() => pick(date)}
                >
                  <Txt size={14} color={C.acid} style={css.grow}>
                    {stats.n ? stats.done + ' / ' + stats.n + ' habits · ' : ''}Open day
                  </Txt>
                  <ChevronRight color={C.acid} size={16} />
                </Pressable>
              </Card>
            )
          })}
        </>
      )}
      {(gallery ? ids : results).length > count && (
        <Button title="Show earlier entries" variant="secondary" onPress={() => limit((n) => n + 12)} />
      )}
    </>
  )
}

export function Reflection({ date }: { date: string }) {
  return <ReflectionEditor key={date} date={date} />
}

function ReflectionEditor({ date }: { date: string }) {
  const { s, update, show, toast, now, pilot } = useSummit()
  const original = s.journal[date]
  const [mood, setMood] = useState(original?.mood ?? 0)
  const [rating, setRating] = useState(original?.rating)
  const [note, setNote] = useState(original?.note ?? '')
  const save = (remove = false) => {
    if (
      !update((state) => {
        const journal = { ...state.journal }
        if (remove) delete journal[date]
        else journal[date] = { note: note.trim(), mood, ...(rating ? { rating } : {}) }
        return { ...(!remove && rating && state.version === 3 ? promote(state) : state), journal }
      })
    )
      return
    show(null)
    toast(remove ? 'Reflection deleted' : 'Reflection saved')
  }
  return (
    <>
      <Txt size={15} color={C.muted}>
        {fullDate(date)}
      </Txt>
      <View style={css.row}>
        <Txt bold style={css.grow}>
          How did you feel?
        </Txt>
        {mood > 0 && (
          <Txt color={C.acid} size={14}>
            {feeling[mood - 1]}
          </Txt>
        )}
      </View>
      <View style={css.row}>
        {moods.map((Icon, i) => {
          const selected = mood === i + 1
          return (
            <Pressable
              key={i}
              onPress={() => setMood(selected ? 0 : i + 1)}
              accessibilityRole="button"
              accessibilityLabel={feeling[i]}
              accessibilityState={{ selected }}
              style={[css.mood, selected && css.selected]}
            >
              <Icon size={24} color={selected ? C.acid : C.muted} />
            </Pressable>
          )
        })}
      </View>
      {pilot && (
        <>
          <View style={css.row}>
            <Txt bold style={css.grow}>
              Rate your day
            </Txt>
            <Txt size={14} color={rating ? C.acid : C.muted}>
              {rating ? rating + '/10' : 'Optional'}
            </Txt>
          </View>
          <View style={{ gap: 6 }}>
            {[1, 6].map((start) => (
              <View key={start} style={css.row}>
                {Array.from({ length: 5 }, (_, i) => {
                  const value = start + i
                  const selected = rating === value
                  return (
                    <Pressable
                      key={value}
                      onPress={() => setRating(selected ? undefined : value)}
                      accessibilityRole="button"
                      accessibilityLabel={value + ' out of 10'}
                      accessibilityHint={selected ? 'Clear the day rating' : 'Rate your day'}
                      accessibilityState={{ selected }}
                      style={[css.mood, css.rating, selected && css.selected]}
                    >
                      <Txt bold color={selected ? C.acid : C.muted}>
                        {value}
                      </Txt>
                    </Pressable>
                  )
                })}
              </View>
            ))}
          </View>
        </>
      )}
      {rating && s.version === 3 ? (
        <Txt size={14} color={C.muted}>
          Saving a rating upgrades this preview record and keeps a recovery copy.
        </Txt>
      ) : null}
      <Field
        label="Notes"
        multiline
        maxLength={3000}
        textAlignVertical="top"
        value={note}
        onChangeText={setNote}
        placeholder="What do you want to remember?"
        style={{ minHeight: 145 }}
      />
      <Button
        title="Save reflection"
        disabled={(!mood && !note.trim() && !rating) || date > now}
        onPress={() => save()}
      />
      {!!original && (
        <Button
          variant="danger"
          title="Delete reflection"
          onPress={() =>
            Alert.alert('Delete this reflection?', fullDate(date), [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => save(true) },
            ])
          }
        />
      )}
    </>
  )
}

// Decode at a bounded resolution before re-encoding, avoiding a full camera-sized bitmap in memory.
async function compressedPhoto(uri: string) {
  const context = ImageManipulator.manipulate(uri, { maxWidth: 1200, maxHeight: 1200 })
  try {
    const rendered = await context.renderAsync()
    try {
      const image = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.76, base64: true })
      // Discard only our newly generated JPEG. The original remains untouched.
      try {
        if (image.uri !== uri && image.uri.startsWith('file:')) new File(image.uri).delete()
      } catch {
        /* cache eviction is safe */
      }
      if (!image.base64) throw new Error('Image unavailable')
      return 'data:image/jpeg;base64,' + image.base64
    } finally {
      rendered.release()
    }
  } finally {
    context.release()
  }
}

export function Photo({ photoId }: { photoId: string }) {
  return <PhotoEditor key={photoId} photoId={photoId} />
}

function PhotoEditor({ photoId }: { photoId: string }) {
  const { s, now, show, savePhoto, photos, toast, update } = useSummit()
  const [problem, fail] = useState('')
  const [busy, setBusy] = useState(false)
  const [compare, setCompare] = useState(false)
  const [draft, stage] = useState<{ image: string; started: string } | null>(null)
  const active = useRef(true),
    pending = useRef(false)
  const current = useRef(s)
  current.current = s
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const date = photoId.slice(-10),
    runId = photoId.slice(0, -11)
  const x = photoTask(s, photoId),
    stored = photos[photoId]
  const visible = draft?.image || stored
  const first = Object.keys(photos)
    .filter((k) => k.slice(0, -11) === runId && k.slice(-10) < date)
    .sort()[0]
  const editable = !!x && !x.run?.archived && date <= now

  function stillEligible(started: string) {
    if (!active.current) return false
    const state = current.current
    const task = photoTask(state, photoId)
    if (started !== localDay(state.rollover) || date > started || !task || task.run?.archived) {
      fail('The day or challenge changed. Reopen the correct date and try again.')
      stage(null)
      return false
    }
    return true
  }
  async function choose(camera: boolean) {
    if (!editable || pending.current) return
    const started = localDay(s.rollover)
    if (started !== now || date > started) {
      fail('The day changed. Reopen the correct date to continue.')
      return
    }
    pending.current = true
    setBusy(true)
    fail('')
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync()
        if (!stillEligible(started)) return
        if (!permission.granted) {
          Alert.alert(
            'Camera access required',
            'Allow camera access to take a photo, or select one from your library.',
            permission.canAskAgain
              ? [{ text: 'OK' }]
              : [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Open settings',
                    onPress: () => {
                      void Linking.openSettings().catch(() =>
                        fail('Open your phone settings to enable camera access.'),
                      )
                    },
                  },
                ],
          )
          return
        }
      }
      // The native system picker grants access to the selected image only.
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: false,
        exif: false,
      }
      const result = camera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options)
      if (result.canceled || !stillEligible(started)) return
      const image = await compressedPhoto(result.assets[0].uri)
      if (stillEligible(started)) {
        stage({ image, started })
        setCompare(false)
      }
    } catch {
      if (active.current) fail('Could not prepare this photo. Try another image or check camera access.')
    } finally {
      pending.current = false
      if (active.current) setBusy(false)
    }
  }

  function save(remove = false) {
    if (!active.current || busy) return
    if (!remove && (!draft || !stillEligible(draft.started))) return
    try {
      savePhoto(photoId, remove ? null : draft!.image, !remove)
      show(null)
      toast(remove ? 'Photo removed' : 'Photo saved on this device')
    } catch {
      fail('Could not save changes. Check your available storage and try again.')
    }
  }
  function toggle() {
    if (!stillEligible(now)) return
    if (
      !update((v) => {
        const item = photoTask(v, photoId)
        if (!item || item.run?.archived) return v
        return record(v, date, item, item.done ? 0 : 1)
      })
    )
      return
    show(null)
  }
  return (
    <>
      <Txt color={C.muted} size={15}>
        {fullDate(date)}
      </Txt>
      {visible ? (
        <View style={css.row}>
          {compare && first && (
            <View style={css.grow}>
              <Image
                style={css.preview}
                resizeMode="contain"
                source={{ uri: photos[first] }}
                accessibilityLabel="Earlier progress photo"
              />
              <Txt size={14} color={C.muted} style={css.caption}>
                {label(first.slice(-10))}
              </Txt>
            </View>
          )}
          <View style={css.grow}>
            <Image
              style={css.preview}
              resizeMode="contain"
              source={{ uri: visible }}
              accessibilityLabel="Selected progress photo"
            />
            {compare && (
              <Txt size={14} color={C.muted} style={css.caption}>
                {label(date)}
              </Txt>
            )}
          </View>
        </View>
      ) : (
        <View style={css.photoEmpty}>
          <Camera size={32} color={C.acid} />
          <Txt color={C.muted} size={15}>
            No photo on this device
          </Txt>
        </View>
      )}
      {!!first && !!visible && (
        <Button
          variant="link"
          title={compare ? 'Show single photo' : 'Compare with ' + label(first.slice(-10))}
          onPress={() => setCompare(!compare)}
        />
      )}
      {!!problem && (
        <Txt size={14} color={C.red}>
          {problem}
        </Txt>
      )}
      {draft ? (
        <>
          <Button
            title={stored ? 'Replace photo and check in' : 'Save photo and check in'}
            onPress={() => save()}
            disabled={busy || !editable}
          />
          <Button
            variant="secondary"
            title="Discard selection"
            onPress={() => {
              stage(null)
              setCompare(false)
            }}
          />
        </>
      ) : (
        <>
          {editable && (
            <>
              <Txt size={14} color={C.muted}>
                Keep a picture in the app or just check off the task. Your checkmark and local photo can be
                removed separately.
              </Txt>
              <Button
                title={busy ? 'Preparing photo…' : 'Take a photo'}
                disabled={busy}
                onPress={() => choose(true)}
              />
              <Button
                variant="secondary"
                title="Choose from library"
                disabled={busy}
                onPress={() => choose(false)}
              />
              <Button
                variant="link"
                title={x?.done ? 'Undo photo check-in' : 'I took my photo'}
                disabled={busy}
                onPress={toggle}
              />
            </>
          )}
          {!!stored && (
            <Button
              variant="danger"
              title="Remove local photo"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  'Remove this photo?',
                  'This removes the picture from Summit on this phone. Your check-in stays unchanged.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove', style: 'destructive', onPress: () => save(true) },
                  ],
                )
              }
            />
          )}
        </>
      )}
    </>
  )
}

const css = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  switcher: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.panel,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 7,
    borderRadius: 12,
  },
  active: { backgroundColor: C.line },
  grow: { flex: 1 },
  footer: { borderTopWidth: 1, borderColor: C.line, marginTop: 8, minHeight: 44, paddingTop: 7 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: '2%' },
  thumbnail: { width: '32%', gap: 6, alignItems: 'center' },
  thumbImage: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: C.panel },
  mood: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.line,
  },
  selected: { backgroundColor: '#bafb4214', borderColor: C.acid },
  rating: { minHeight: 44 },
  preview: { width: '100%', aspectRatio: 3 / 4, maxHeight: 360, borderRadius: 16, backgroundColor: C.bg },
  photoEmpty: {
    gap: 12,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 130,
    borderColor: C.line,
    borderWidth: 1,
  },
  caption: { textAlign: 'center', marginTop: 8 },
})

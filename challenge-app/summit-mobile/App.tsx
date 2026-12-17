import React, { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets, initialWindowMetrics } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { StatusBar } from 'expo-status-bar'
import { randomUUID } from 'expo-crypto'
import { useFonts } from 'expo-font'
import * as Haptics from 'expo-haptics'
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  LayoutGrid,
  Plus,
  Settings2,
  Target,
  X,
} from 'lucide-react-native'
import { localDay, historySummary, type State } from './lib/model'
import { setUuidProvider } from './lib/uuid'
import { changeTask } from './lib/device'
import { device } from './src/store'
import {
  Fonts,
  C,
  Display,
  Txt,
  Button,
  DayField,
  Context,
  styles,
  type Sheet,
  type Tab,
  type SummitUI,
  useSummit,
} from './src/ui'
import { Goals, GoalDetail, HabitEditor } from './src/Goals'
import { CalendarScreen, Insights } from './src/History'
import { Journal, Photo, Reflection } from './src/Journal'
import { Today, Entry, Workout } from './src/Today'
import { Settings } from './src/Settings'
import { PlannerSheet } from './src/Planner'
import { useTaskReminders } from './src/TaskReminder'
import { VisionSheet } from './src/Vision'
import { Notebook, RestSettings } from './src/Extras'
import { PlanBuilder } from './src/PlanBuilder'
import { startPlan } from './lib/core/tracker'
import { Challenge } from './src/Challenge'
setUuidProvider(randomUUID)

const tabs = {
  Today: LayoutGrid,
  Calendar: CalendarDays,
  Goals: Target,
  Insights: ChartNoAxesColumn,
  Journal: BookOpen,
}
const titles = {
  planner: 'Daily plan',
  vision: 'Vision',
  break: 'Planned rest',
  notebook: 'Notebook',
  habit: 'New habit or goal',
  goal: 'Goal progress',
  challenge: 'Challenge',
  builder: 'Challenge builder',
  settings: 'Settings',
  date: 'Jump to date',
  entry: 'Log progress',
  timer: 'Workout',
  photo: 'Progress photo',
  reflection: 'Reflection',
}

function ChooseDate() {
  const { day, now, pick } = useSummit(),
    [d, set] = useState(day)
  return (
    <>
      <DayField label="Date" value={d} onChange={set} />
      <Button title="Open day" onPress={() => pick(d)} />
      <Button title="Back to today" variant="secondary" onPress={() => pick(now)} />
    </>
  )
}

function Content({ sheet: x, top }: { sheet: Sheet; top: () => void }) {
  const { now, s, pilot, show, update, toast, pick } = useSummit()
  switch (x.type) {
    case 'planner':
      return pilot ? <PlannerSheet day={x.day} goalId={x.goalId} top={top} /> : null
    case 'vision':
      return pilot ? <VisionSheet /> : null
    case 'break':
      return pilot ? <RestSettings id={x.id} /> : null
    case 'notebook':
      return pilot ? <Notebook top={top} /> : null
    case 'builder':
      if (!pilot) return null
      return (
        <PlanBuilder
          draft={x.draft}
          now={now}
          cutoff={s.rollover}
          onStep={top}
          onCancel={() => show(null)}
          onStart={(a) => {
            if (update((before) => startPlan(before, a))) {
              pick(now < a.start ? a.start : now > a.lastDay ? a.lastDay : now)
              toast('Challenge added')
            }
          }}
        />
      )
    case 'challenge':
      return <Challenge id={x.id} />
    case 'habit':
      return <HabitEditor id={x.id} kind={x.kind} preset={x.preset} />
    case 'goal':
      return <GoalDetail id={x.id} />
    case 'reflection':
      return <Reflection date={x.date} />
    case 'photo':
      return <Photo photoId={x.photoId} />
    case 'entry':
      return <Entry task={x.key} date={x.date} />
    case 'timer':
      return <Workout task={x.key} date={x.date} />
    case 'settings':
      return <Settings />
    case 'date':
      return <ChooseDate />
  }
}

function Toast({ message }: { message: string }) {
  return message ? (
    <View
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={{ position: 'absolute', left: 18, right: 18, bottom: 104, alignItems: 'center' }}
    >
      <View style={{ backgroundColor: C.acid, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 18 }}>
        <Txt size={14} bold color={C.bg}>
          {message}
        </Txt>
      </View>
    </View>
  ) : null
}

function Dashboard({ start }: { start: State }) {
  const insets = useSafeAreaInsets()
  const [s, setState] = useState(start),
    live = useRef(start)
  useTaskReminders(s.planner?.tasks)
  const [now, setNow] = useState(() => localDay(start.rollover)),
    [selected, select] = useState<string | null>(null)
  const day = selected || now
  const [tab, setTab] = useState<Tab>('Today'),
    [sheet, show] = useState<Sheet | null>(null)
  const [photos, setAlbum] = useState(() => device().photos())
  const [message, banner] = useState(''),
    timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const sheetRef = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [undoEdit, remember] = useState<{ before: State; after: State }>()
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const toast = (msg: string) => {
    clearTimeout(timeout.current)
    banner(msg)
    timeout.current = setTimeout(() => banner(''), 2500)
  }
  useEffect(() => {
    if (sheet) banner('')
  }, [sheet])
  const midnight = () => setNow(localDay(live.current.rollover))
  useEffect(() => {
    const observer = AppState.addEventListener('change', (v) => {
      if (v === 'active') midnight()
    })
    const tick = setInterval(midnight, 15000)
    return () => {
      clearTimeout(timeout.current)
      clearInterval(tick)
      observer.remove()
    }
  }, [])
  function pick(d: string) {
    select(d === localDay(live.current.rollover) ? null : d)
    show(null)
    setTab('Today')
    scroller.current?.scrollTo({ y: 0, animated: false })
  }
  function go(t: Tab) {
    show(null)
    if (t === 'Today') select(null)
    setTab(t)
    scroller.current?.scrollTo({ y: 0, animated: t === tab })
  }
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'Today' && !selected) return false
      go('Today')
      return true
    })
    return () => back.remove()
  }, [tab, selected])
  function apply(v: State) {
    live.current = v
    setState(v)
    midnight()
  }
  function update(fn: (state: State) => State) {
    try {
      const before = live.current,
        next = fn(before)
      if (next === before) return false
      const stored = device().save(next)
      remember(
        before.version === 4 && before.challenges !== next.challenges ? { before, after: stored } : undefined,
      )
      apply(stored)
      return true
    } catch (error) {
      clearTimeout(timeout.current)
      banner('')
      Alert.alert(
        'Couldn’t save changes',
        error instanceof Error && error.message.startsWith('Unlink')
          ? error.message
          : 'Your previous records are intact. Check the entry and available storage, then try again.',
      )
      return false
    }
  }
  function replace(next: State) {
    apply(next)
    setAlbum(device().photos())
    go('Today')
  }
  const ctx: SummitUI = {
    pilot: process.env.EXPO_PUBLIC_SUMMIT_V4_WRITE === '1' || s.version === 4,
    s,
    now,
    day,
    pick,
    go,
    show,
    toast,
    update,
    photos,
    savePhoto(id, value, check) {
      apply(device().savePhoto(live.current, id, value, check))
      setAlbum(device().photos())
    },
    restore(data, images) {
      replace(device().restore(data, images))
    },
    undo() {
      replace(device().undo())
    },
    change(key, d, action, rest) {
      const previous = live.current
      if (localDay(previous.rollover) !== now) {
        midnight()
        toast('The day changed. Check the date and try again.')
        return false
      }
      update((before) => changeTask(before, d, key, action, rest))
      if (previous === live.current) return false
      if (!historySummary(previous, d).full && historySummary(live.current, d).full) {
        toast('All tasks complete for this day')
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      } else void Haptics.selectionAsync().catch(() => {})
      return true
    },
  }
  const bottom = Math.max(insets.bottom, 9)
  return (
    <Context.Provider value={ctx}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top }}>
        <View style={[styles.line, css.header]}>
          {tab === 'Today' ? (
            <View style={[styles.row, { gap: 6 }]}>
              <Svg width={36} height={24} viewBox="0 0 46 28">
                <Path
                  d="M0 27 17 0l4.6 7.2L9 27zm13 0 15-24 16 24H27.5L23 20h8l-3-4.9L20.7 27Z"
                  fill={C.acid}
                />
              </Svg>
              <Display size={28}>SUMMIT</Display>
            </View>
          ) : (
            <Display size={33}>{tab.toUpperCase()}</Display>
          )}
          <View style={[styles.row, { gap: 6 }]}>
            <Pressable
              style={[styles.circle, { backgroundColor: 'transparent' }]}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              onPress={() => show({ type: 'settings' })}
            >
              <Settings2 size={23} color={C.text} />
            </Pressable>
            <Pressable
              style={[styles.circle, { backgroundColor: C.acid, width: 40, height: 40 }]}
              hitSlop={3}
              accessibilityRole="button"
              accessibilityLabel={tab === 'Journal' ? 'Write a reflection' : 'Add a habit or goal'}
              onPress={() =>
                show(
                  tab === 'Journal'
                    ? { type: 'reflection', date: now }
                    : { type: 'habit', kind: tab === 'Goals' ? 'total' : 'check' },
                )
              }
            >
              <Plus color={C.bg} size={24} strokeWidth={2.4} />
            </Pressable>
          </View>
        </View>
        <ScrollView
          key={tab}
          ref={scroller}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={css.body}
        >
          {undoEdit?.after === s && (
            <View style={styles.line}>
              <Txt size={14} color={C.muted}>
                Last challenge change
              </Txt>
              <Button
                title="Undo"
                variant="link"
                onPress={() => {
                  if (update((before) => (before === undoEdit.after ? undoEdit.before : before))) {
                    remember(undefined)
                    toast('Challenge change undone')
                  }
                }}
              />
            </View>
          )}
          {tab === 'Today' ? (
            <Today key={day} />
          ) : tab === 'Calendar' ? (
            <CalendarScreen />
          ) : tab === 'Goals' ? (
            <Goals />
          ) : tab === 'Insights' ? (
            <Insights />
          ) : (
            <Journal />
          )}
        </ScrollView>
        <View accessibilityRole="tablist" style={[css.nav, { paddingBottom: bottom }]}>
          {(Object.keys(tabs) as Tab[]).map((t) => {
            const Icon = tabs[t],
              active = t === tab,
              color = active ? C.acid : '#999da6'
            return (
              <Pressable
                key={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => go(t)}
                style={css.tab}
              >
                <Icon size={22} color={color} strokeWidth={active ? 2.25 : 1.75} />
                <Txt numberOfLines={1} adjustsFontSizeToFit size={11} color={color} bold={active}>
                  {t}
                </Txt>
              </Pressable>
            )
          })}
        </View>
        {!sheet && <Toast message={message} />}
        {sheet && (
          <Modal
            visible
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={() => show(null)}
            statusBarTranslucent
          >
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={{
                flex: 1,
                backgroundColor: C.bg,
                paddingTop: Platform.OS === 'android' ? insets.top : 4,
              }}
            >
              <View style={[styles.line, css.header]}>
                <Txt bold size={21} style={{ flex: 1 }}>
                  {sheet.type === 'habit' && sheet.id ? 'Edit habit or goal' : titles[sheet.type]}
                </Txt>
                <Pressable
                  style={styles.circle}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                  onPress={() => show(null)}
                >
                  <X color={C.text} size={21} />
                </Pressable>
              </View>
              <ScrollView
                ref={sheetRef}
                key={sheet.type}
                contentContainerStyle={[css.body, { paddingBottom: bottom + 28 }]}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              >
                <Content sheet={sheet} top={() => sheetRef.current?.scrollTo({ y: 0, animated: false })} />
              </ScrollView>
              <Toast message={message} />
            </KeyboardAvoidingView>
          </Modal>
        )}
      </View>
    </Context.Provider>
  )
}

function Boot() {
  const [start, ready] = useState<State>(),
    [failed, setFailed] = useState(false)
  function load() {
    try {
      const db = device()
      db.photos()
      ready(db.load())
    } catch {
      setFailed(true)
    }
  }
  useEffect(load, [])
  if (start) return <Dashboard start={start} />
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 18, backgroundColor: C.bg }}>
      {failed ? (
        <>
          <Txt bold size={22}>
            Couldn’t open Summit
          </Txt>
          <Txt color={C.muted}>
            Check free space and your Expo Go version. Your existing records haven’t been reset.
          </Txt>
          <Button title="Try again" onPress={load} />
        </>
      ) : (
        <ActivityIndicator color={C.acid} />
      )}
    </View>
  )
}
export default function App() {
  const [loaded] = useFonts({
    DM: require('./assets/DM-Regular.ttf'),
    DMBold: require('./assets/DM-Bold.ttf'),
    Summit: require('./assets/Summit.ttf'),
  })
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics} style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <Fonts.Provider value={loaded}>
        <Boot />
      </Fonts.Provider>
    </SafeAreaProvider>
  )
}
const css = StyleSheet.create({
  header: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10, minHeight: 64 },
  nav: {
    flexDirection: 'row',
    borderTopColor: C.line,
    borderTopWidth: 1,
    paddingTop: 8,
    backgroundColor: '#111215',
    paddingHorizontal: 6,
  },
  tab: { gap: 5, alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 48 },
  body: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 40,
    gap: 16,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 660,
  },
})

import React, { createContext, useContext, useState, type ReactNode } from 'react'
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextProps,
  type ViewStyle,
  type StyleProp,
  type TextInputProps,
} from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import {
  BookOpen,
  BriefcaseBusiness,
  Brain,
  CalendarDays,
  Camera,
  ChevronDown,
  CodeXml,
  Droplets,
  Dumbbell,
  HeartPulse,
  Moon,
  Music,
  PencilLine,
  PiggyBank,
  Salad,
  Star,
  Target,
  Trees,
  type LucideIcon,
} from 'lucide-react-native'
import { type State, type Habit, type IconName, fullDate } from '../lib/model'
import { toDateKey } from '../lib/dates'
export const C = {
  bg: '#0b0c0e',
  panel: '#151619',
  line: '#2b2d31',
  text: '#f7f8fa',
  muted: '#aaadb6',
  acid: '#c1fa49',
  red: '#ff897d',
  soft: '#202226',
}
export type Sheet =
  | { type: 'habit'; id?: string; kind?: Habit['kind']; preset?: Partial<Habit> }
  | { type: 'goal'; id: string }
  | { type: 'planner'; day?: string; goalId?: string }
  | { type: 'vision' | 'notebook' }
  | { type: 'break'; id: string }
  | { type: 'builder'; draft?: import('../lib/core/plan').Plan }
  | { type: 'challenge'; id?: string }
  | { type: 'reflection'; date: string }
  | { type: 'settings' | 'date' }
  | { type: 'photo'; photoId: string }
  | { type: 'entry' | 'timer'; key: string; date: string }
export type Tab = 'Today' | 'Calendar' | 'Goals' | 'Insights' | 'Journal'
export type SummitUI = {
  s: State
  pilot: boolean
  now: string
  day: string
  update: (fn: (s: State) => State) => boolean
  pick: (date: string) => void
  go: (tab: Tab) => void
  show: (sheet: Sheet | null) => void
  toast: (text: string) => void
  photos: Record<string, string>
  savePhoto: (key: string, value: string | null, check?: boolean) => void
  undo: () => void
  restore: (data: State, photos?: Record<string, string>) => void
  change: (key: string, d: string, n: number | 'toggle' | 'plus' | 'minus', rest?: boolean) => boolean
}
export const Context = createContext<SummitUI>(null!)
export const useSummit = () => useContext(Context)
export const Fonts = createContext(true)
export function Txt({
  size = 16,
  color = C.text,
  bold = false,
  style,
  ...rest
}: TextProps & { size?: number; color?: string; bold?: boolean }) {
  const custom = useContext(Fonts)
  return (
    <Text
      maxFontSizeMultiplier={1.65}
      {...rest}
      style={[
        {
          fontSize: size,
          color,
          letterSpacing: size > 21 ? -0.75 : -0.18,
          fontFamily: custom ? (bold ? 'DMBold' : 'DM') : undefined,
          fontWeight: !custom && bold ? '700' : undefined,
        },
        style,
      ]}
    />
  )
}
export function Display({ children, size = 54, style, ...rest }: TextProps & { size?: number }) {
  const ready = useContext(Fonts)
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={1.25}
      style={[
        {
          color: C.text,
          fontSize: size,
          includeFontPadding: false,
          letterSpacing: -0.4,
          fontFamily: ready ? 'Summit' : undefined,
          ...(!ready ? { fontWeight: '900' as const, fontStyle: 'italic' as const } : {}),
        },
        style,
      ]}
    >
      {children}
    </Text>
  )
}
export function Card({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}
export function Button({
  title,
  variant = 'primary',
  disabled = false,
  onPress,
}: {
  title: string
  variant?: 'primary' | 'secondary' | 'link' | 'danger'
  disabled?: boolean
  onPress: () => void
}) {
  const solid = variant === 'primary',
    danger = variant === 'danger',
    link = variant === 'link'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          opacity: disabled ? 0.42 : pressed ? 0.72 : 1,
          backgroundColor: solid ? C.acid : danger ? '#381e22' : link ? 'transparent' : C.soft,
          paddingHorizontal: link ? 6 : 14,
        },
      ]}
    >
      <Txt
        bold
        size={15}
        color={solid ? '#101409' : danger ? C.red : link ? C.acid : C.text}
        style={{ textAlign: 'center' }}
      >
        {title}
      </Txt>
    </Pressable>
  )
}
export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const ready = useContext(Fonts)
  return (
    <View style={{ gap: 7 }}>
      <Txt bold size={14}>
        {label}
      </Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#858994"
        selectionColor={C.acid}
        keyboardAppearance="dark"
        {...props}
        style={[
          styles.field,
          { fontFamily: ready ? 'DM' : undefined },
          props.multiline ? { minHeight: 115, textAlignVertical: 'top' } : null,
          style,
        ]}
      />
    </View>
  )
}
export function DayField({
  label,
  value,
  onChange,
  min = '1900-01-01',
  max = '2199-12-31',
}: {
  label: string
  value: string
  onChange: (key: string) => void
  min?: string
  max?: string
}) {
  const [visible, set] = useState(false)
  const date = (key: string) => new Date(key + 'T12:00:00')
  const clamped = value && value >= min && value <= max ? value : min
  return (
    <View style={{ gap: 7 }}>
      <Txt bold size={14}>
        {label}
      </Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: value ? fullDate(value) : 'Choose a date' }}
        onPress={() => {
          Keyboard.dismiss()
          set(!visible)
        }}
        style={[styles.field, styles.row]}
      >
        <CalendarDays size={18} color={C.muted} />
        <Txt style={{ flex: 1 }} size={15}>
          {value ? fullDate(value) : 'Choose a date'}
        </Txt>
        <ChevronDown size={18} color={C.muted} />
      </Pressable>
      {visible && (
        <DateTimePicker
          value={date(clamped)}
          minimumDate={date(min)}
          maximumDate={date(max < min ? min : max)}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          mode="date"
          themeVariant="dark"
          accentColor={C.acid}
          onDismiss={() => set(false)}
          onValueChange={(_, v) => {
            if (Platform.OS !== 'ios') set(false)
            onChange(toDateKey(v))
          }}
        />
      )}
      {visible && Platform.OS === 'ios' && (
        <Button title="Done" variant="secondary" onPress={() => set(false)} />
      )}
    </View>
  )
}
export const badges: Record<IconName, [LucideIcon, string]> = {
  move: [Dumbbell, C.acid],
  outside: [Trees, '#51dfb4'],
  food: [Salad, '#ffb367'],
  water: [Droplets, '#66b8ff'],
  book: [BookOpen, '#b59afe'],
  photo: [Camera, '#fa91b1'],
  money: [PiggyBank, '#51dfb4'],
  moon: [Moon, '#b59afe'],
  heart: [HeartPulse, '#fa91b1'],
  mind: [Brain, '#b59afe'],
  work: [BriefcaseBusiness, '#66b8ff'],
  music: [Music, '#fa91b1'],
  pencil: [PencilLine, '#ffb367'],
  target: [Target, C.acid],
  star: [Star, C.acid],
  code: [CodeXml, '#66b8ff'],
}
export function Art({ icon, size = 42 }: { icon: IconName; size?: number }) {
  const [I, color] = badges[icon] || badges.star
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.29,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: color + '18',
      }}
    >
      <I color={color} size={size * 0.52} strokeWidth={1.85} />
    </View>
  )
}
export function Bar({ rate, color = C.acid }: { rate: number; color?: string }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.max(rate, 0)) }}
      style={{ height: 5, borderRadius: 5, overflow: 'hidden', backgroundColor: '#33353a' }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(rate, 100))}%`,
          height: 5,
          borderRadius: 5,
          backgroundColor: color,
        }}
      />
    </View>
  )
}
export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  card: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 19,
    padding: 16,
    backgroundColor: C.panel,
    gap: 12,
  },
  field: {
    borderRadius: 13,
    borderColor: '#383a40',
    borderWidth: 1,
    backgroundColor: '#111215',
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 48,
    color: C.text,
    fontSize: 16,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    paddingVertical: 12,
    minHeight: 46,
  },
  circle: {
    borderRadius: 24,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.soft,
  },
})

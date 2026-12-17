import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import {
  Award,
  ChevronDown,
  ChevronUp,
  Check,
  Circle,
  Flag,
  Target,
  Timer,
  BookOpen,
  Flame,
  CalendarCheck,
  Mountain,
  Trophy,
} from 'lucide-react-native'
import { rewards, scoringNote } from '../lib/core/rewards'
import { fmt } from '../lib/model'
import { Bar, C, Card, Display, styles, Txt, useSummit } from './ui'

const badges = [Flag, Target, Timer, BookOpen, Flame, CalendarCheck, Mountain, Trophy]
export function Rewards() {
  const { s, now } = useSummit()
  const [open, toggle] = useState(false)
  const r = useMemo(() => rewards(s, now), [s, now])
  const Chevron = open ? ChevronUp : ChevronDown
  const { monthly: m } = r
  const max = Math.max(m.current, m.best ?? 0, 1)
  return (
    <Card>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={
          'Level ' +
          r.level +
          ', ' +
          r.tier +
          '. ' +
          r.xp +
          ' XP. ' +
          r.unlocked +
          ' of ' +
          r.badges.length +
          ' badges. ' +
          r.remaining +
          ' XP to level up.'
        }
        accessibilityHint="Show or hide points, monthly records and badge details"
        onPress={() => toggle(!open)}
        style={({ pressed }) => [css.summary, pressed && css.pressed]}
      >
        <View style={styles.row}>
          <View style={css.medal}>
            <Award size={23} color={C.acid} />
          </View>
          <View style={css.flex}>
            <Txt bold size={12} color={C.acid}>
              LEVEL {r.level} · {fmt(r.xp)} XP
            </Txt>
            <Display size={26}>{r.tier.toUpperCase()}</Display>
          </View>
          <Chevron size={19} color={C.muted} />
        </View>
        <Bar rate={r.progress} />
        <View style={[styles.line, css.wrap]}>
          <Txt size={13} color={C.muted}>
            {r.remaining} XP to level up
          </Txt>
          <Txt bold size={13}>
            {r.unlocked} / {r.badges.length} badges
          </Txt>
        </View>
      </Pressable>
      {open && (
        <>
          <View style={css.section}>
            <View style={[styles.line, css.wrap]}>
              <Txt size={17} bold>
                Today
              </Txt>
              <Txt size={16} color={C.acid} bold>
                {r.today} / {r.dailyCap} XP
              </Txt>
            </View>
            {r.breakdown.map((row) => {
              const Icon = row.earned ? Check : Circle
              return (
                <View
                  key={row.title}
                  style={styles.row}
                  accessible
                  accessibilityLabel={
                    row.title + ', ' + row.amount + ' XP, ' + (row.earned ? 'earned' : 'open')
                  }
                >
                  <Icon size={16} color={row.earned ? C.acid : C.muted} />
                  <Txt style={css.flex} size={14}>
                    {row.title}
                  </Txt>
                  <Txt size={13} bold color={row.earned ? C.acid : C.muted}>
                    +{row.amount} XP
                  </Txt>
                </View>
              )
            })}
            <Txt color={C.muted} size={13}>
              {scoringNote}
            </Txt>
          </View>
          <View style={css.section}>
            <Txt size={17} bold>
              Personal record
            </Txt>
            <View style={[styles.line, css.wrap]}>
              <Txt size={14}>{m.label}</Txt>
              <Txt size={14} bold>
                {fmt(m.current)} XP
              </Txt>
            </View>
            <Bar rate={Math.round((100 * m.current) / max)} />
            {m.best !== undefined && (
              <>
                <View style={[styles.line, css.wrap]}>
                  <Txt size={14}>{m.bestLabel}</Txt>
                  <Txt size={14} bold>
                    {fmt(m.best)} XP
                  </Txt>
                </View>
                <Bar rate={Math.round((100 * m.best) / max)} color={C.muted} />
              </>
            )}
            <Txt size={13} color={C.muted}>
              {m.recordText}
            </Txt>
          </View>
          <View style={css.section}>
            <Txt size={17} bold>
              Badges
            </Txt>
            <Txt color={C.acid} size={14}>
              {r.next ? 'Up next · ' + r.next.title : 'All badges earned'}
            </Txt>
            {r.badges.map((badge, i) => {
              const Icon = badges[i]
              return (
                <View
                  key={badge.title}
                  style={styles.row}
                  accessible
                  accessibilityLabel={
                    badge.title +
                    '. ' +
                    badge.rule +
                    '. ' +
                    (badge.earned ? 'Earned' : badge.progress + ' of ' + badge.target)
                  }
                >
                  <View style={[css.icon, badge.earned && css.tint]}>
                    <Icon color={badge.earned ? C.acid : C.muted} size={18} />
                  </View>
                  <View style={[css.flex, css.copy]}>
                    <Txt bold size={15}>
                      {badge.title}
                    </Txt>
                    <Txt size={13} color={C.muted}>
                      {badge.rule}
                    </Txt>
                  </View>
                  {badge.earned ? (
                    <Check size={18} color={C.acid} />
                  ) : (
                    <Txt size={13} color={C.muted}>
                      {badge.progress} / {badge.target}
                    </Txt>
                  )}
                </View>
              )
            })}
          </View>
        </>
      )}
    </Card>
  )
}
const css = StyleSheet.create({
  summary: { gap: 10 },
  pressed: { opacity: 0.72 },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1, minWidth: 0 },
  copy: { gap: 2 },
  medal: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#29331d',
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.soft,
  },
  tint: { backgroundColor: '#29331d' },
  section: { gap: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14 },
})

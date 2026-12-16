import { useEffect, useState, useSyncExternalStore } from 'react'
import { Alert, AppState, Linking, Platform, Switch, View } from 'react-native'
import * as Notifications from 'expo-notifications'
import type { DayTask } from '../lib/core/planner'
import { dueTime, reminderKey, reminderKeys, taskReminders } from '../lib/taskReminders'
import { Button, C, styles, Txt } from './ui'
import { hours, S } from './PlannerUI'

const sandbox = process.env.EXPO_PUBLIC_SUMMIT_SANDBOX === '1'
const channelId = sandbox ? 'summit-task-preview' : 'summit-task'
const reminders = taskReminders(
  {
    pending: async () => (await Notifications.getAllScheduledNotificationsAsync()).map((r) => r.identifier),
    cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),
    async requestAccess() {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(channelId, {
          name: sandbox ? 'Summit preview tasks' : 'Summit tasks',
          importance: Notifications.AndroidImportance.DEFAULT,
        })
      }
      const permission = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      })
      return permission.granted
    },
    async schedule({ identifier, content, date }) {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content: { ...content, sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, channelId, date },
      })
    },
  },
  sandbox,
)

export function useTaskReminders(tasks?: DayTask[]) {
  // Saving revalidates the entire tracker. Only a timing or completion change needs an OS read.
  const keys = reminderKeys(tasks)
  useEffect(() => {
    function refresh() {
      void reminders.reconcile(reminderKeys(tasks)).then(({ failed }) => {
        if (failed)
          Alert.alert(
            'Couldn’t remove a reminder',
            'An old task alert may still arrive. Summit will try again when you reopen it.',
          )
      })
    }
    refresh()
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh()
    })
    return () => listener.remove()
  }, [keys])
}

export function TaskReminder({ task }: { task: DayTask }) {
  const key = reminderKey(task)
  const { ready, active, unavailable } = useSyncExternalStore(
    reminders.subscribe,
    reminders.read,
    reminders.read,
  )
  const [busy, setBusy] = useState(false)
  const [denied, setDenied] = useState(false)
  const [, refresh] = useState(0)
  useEffect(() => {
    if (!key) return
    const ms = dueTime(key) - Date.now()
    if (ms <= 0 || ms > 2147483647) return
    const timer = setTimeout(() => refresh((n) => n + 1), ms + 1)
    return () => clearTimeout(timer)
  }, [key])
  if (!key || !task.time || dueTime(key) <= Date.now()) return null

  async function toggle(key: string, on: boolean) {
    setBusy(true)
    try {
      const result = await reminders.change(key, on)
      setDenied(result === 'denied')
      if (result === 'expired')
        Alert.alert('This task time has changed', 'Choose a future time to add a reminder.')
    } catch {
      Alert.alert('Couldn’t update the reminder', 'Check your notification settings and try again.')
    } finally {
      setBusy(false)
    }
  }
  const label = 'Remind me at ' + hours(task.time)
  return (
    <View style={S.tight}>
      <View style={[styles.row, { minHeight: 44 }]}>
        <Txt size={15} bold style={S.flex}>
          {label}
        </Txt>
        <Switch
          accessibilityLabel={label}
          hitSlop={6}
          value={active.has(key)}
          disabled={!ready || busy || unavailable}
          onValueChange={(value) => void toggle(key, value)}
          thumbColor={Platform.OS === 'android' ? C.text : undefined}
          trackColor={{ true: C.acid, false: C.line }}
        />
      </View>
      {denied ? (
        <>
          <Txt size={14} color={C.red}>
            Allow Summit notifications on this phone, then try again.
          </Txt>
          <Button
            title="Open settings"
            variant="link"
            onPress={() =>
              void Linking.openSettings().catch(() =>
                Alert.alert('Open notification settings on this phone.'),
              )
            }
          />
        </>
      ) : (
        <Txt size={13} color={C.muted}>
          {unavailable
            ? 'Reminders are unavailable on this phone.'
            : 'Private alert on this phone. Moving the task or changing its time turns the alert off.'}
        </Txt>
      )}
    </View>
  )
}

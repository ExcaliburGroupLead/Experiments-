import React, { useEffect, useRef, useState } from 'react'
import { Alert, AppState, Keyboard, Linking, Platform, Pressable, Switch, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Bell, ChevronDown, Clock3, HardDrive, UserRound } from 'lucide-react-native'
import * as Notifications from 'expo-notifications'
import * as DocumentPicker from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { backup, range } from '../lib/model'
import { backupPrefix, csv, restoreSummary } from '../lib/device'
import { device } from './store'
import { Button, C, Card, Field, styles, Txt, useSummit } from './ui'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

function Profile() {
  const { s, update, toast } = useSummit()
  const [profile, setProfile] = useState(s.profile)
  const [diet, setDiet] = useState(s.diet)
  const [book, setBook] = useState(s.book)
  const [rollover, setRollover] = useState(s.rollover)
  const dirty = profile !== s.profile || diet !== s.diet || book !== s.book || rollover !== s.rollover

  function save() {
    Keyboard.dismiss()
    const clean = { profile: profile.trim(), book: book.trim(), diet: diet.trim(), rollover }
    if (!update((current) => ({ ...current, ...clean }))) return
    toast('Routine saved')
    setProfile(clean.profile)
    setBook(clean.book)
    setDiet(clean.diet)
  }

  return (
    <Card>
      <View style={styles.row}>
        <UserRound size={20} color={C.acid} />
        <Txt bold size={19}>
          Your routine
        </Txt>
      </View>
      <Field
        label="Name"
        placeholder="Your first name"
        value={profile}
        onChangeText={setProfile}
        maxLength={60}
        autoCapitalize="words"
      />
      <Field
        label="Current book"
        placeholder="What are you reading?"
        value={book}
        onChangeText={setBook}
        maxLength={120}
      />
      <Field
        label="Diet plan"
        placeholder="Write the rules you’re following"
        value={diet}
        onChangeText={setDiet}
        multiline
        maxLength={220}
        style={{ minHeight: 80 }}
      />
      <Txt bold size={14}>
        Start a new day at
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {range(7).map((hour) => {
          const active = hour === rollover
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={hour === 0 ? 'Midnight' : hour + ' AM'}
              key={hour}
              onPress={() => setRollover(hour)}
              style={{
                backgroundColor: active ? C.acid : C.soft,
                minWidth: 55,
                minHeight: 44,
                flexGrow: 1,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 12,
              }}
            >
              <Txt bold size={14} color={active ? C.bg : C.text}>
                {hour || 12} AM
              </Txt>
            </Pressable>
          )
        })}
      </View>
      <Txt size={14} color={C.muted}>
        {rollover
          ? 'Until ' + rollover + ' AM, check-ins count toward yesterday.'
          : 'Your checklist rolls over at midnight, local time.'}{' '}
        Past records stay on their original dates.
      </Txt>
      <Button title="Save routine" disabled={!dirty} onPress={save} />
    </Card>
  )
}

const reminderId = 'summit-evening'
const channelId = 'summit-local'
const defaultMinutes = 20 * 60

function Reminder() {
  const [scheduled, setScheduled] = useState<number | null>(null)
  const [minutes, setMinutes] = useState(defaultMinutes)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const busy = useRef(false)
  const date = new Date()
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0)
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const enabled = scheduled !== null

  useEffect(() => {
    let active = true
    async function read() {
      try {
        const [requests, permission] = await Promise.all([
          Notifications.getAllScheduledNotificationsAsync(),
          Notifications.getPermissionsAsync(),
        ])
        if (!active || busy.current) return
        const entry = requests.find((request) => request.identifier === reminderId)
        const value = entry?.content.data?.minutes
        const next = typeof value === 'number' ? value : defaultMinutes
        setScheduled(entry ? next : null)
        if (entry) setMinutes(next)
        setBlocked(!permission.granted && !permission.canAskAgain)
        setUnavailable(false)
        setReady(true)
      } catch {
        if (active) setUnavailable(true)
      }
    }
    void read()
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !busy.current) void read()
    })
    return () => {
      active = false
      subscription.remove()
    }
  }, [])

  async function change(value: number | null) {
    if (busy.current) return
    busy.current = true
    setSaving(true)
    setOpen(false)
    try {
      if (value === null) {
        await Notifications.cancelScheduledNotificationAsync(reminderId)
      } else {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync(channelId, {
            name: 'Summit reminders',
            importance: Notifications.AndroidImportance.DEFAULT,
          })
        }
        const permission = await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        })
        setBlocked(!permission.granted)
        if (!permission.granted) {
          if (scheduled !== null) setMinutes(scheduled)
          return
        }
        await Notifications.scheduleNotificationAsync({
          identifier: reminderId,
          content: {
            title: 'Summit',
            body: 'Take a minute to check off today’s habits and write down one win.',
            sound: 'default',
            data: { minutes: value },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            channelId,
            hour: Math.floor(value / 60),
            minute: value % 60,
          },
        })
      }
      setScheduled(value)
      if (value !== null) setMinutes(value)
    } catch {
      if (scheduled !== null) setMinutes(scheduled)
      Alert.alert('Couldn’t update the reminder', 'Check your notification settings and try again.')
    } finally {
      setSaving(false)
      busy.current = false
    }
  }

  return (
    <Card>
      <View style={styles.row}>
        <Bell size={20} color={C.acid} />
        <Txt bold size={19} style={{ flex: 1 }}>
          Daily reminder
        </Txt>
        <Switch
          accessibilityLabel="Daily reminder"
          value={enabled}
          disabled={!ready || saving || unavailable}
          trackColor={{ true: C.acid, false: C.line }}
          onValueChange={(on) => void change(on ? minutes : null)}
        />
      </View>
      <Txt size={14} color={C.muted}>
        Get a local notification on this phone every day, even when Summit is closed.
      </Txt>
      {unavailable ? (
        <Txt color={C.red}>Reminders aren’t available on this device.</Txt>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reminder time"
            accessibilityValue={{ text: time }}
            accessibilityState={{ expanded: open }}
            disabled={!ready || saving}
            style={[styles.row, styles.field]}
            onPress={() => {
              Keyboard.dismiss()
              if (open && scheduled !== null) setMinutes(scheduled)
              setOpen(!open)
            }}
          >
            <Clock3 color={C.muted} size={18} />
            <Txt style={{ flex: 1 }}>{time}</Txt>
            <ChevronDown color={C.muted} size={18} />
          </Pressable>
          {open && (
            <DateTimePicker
              value={date}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              mode="time"
              themeVariant="dark"
              accentColor={C.acid}
              onDismiss={() => setOpen(false)}
              onValueChange={(_, v) => {
                const next = v.getHours() * 60 + v.getMinutes()
                setMinutes(next)
                if (Platform.OS !== 'ios') {
                  setOpen(false)
                  if (enabled) void change(next)
                }
              }}
            />
          )}
          {open && Platform.OS === 'ios' && (
            <Button
              title={enabled ? 'Save time' : 'Done'}
              variant="secondary"
              onPress={() => {
                setOpen(false)
                if (enabled) void change(minutes)
              }}
            />
          )}
          {blocked && (
            <>
              <Txt size={14} color={C.red}>
                Notifications are off in your phone’s settings.
              </Txt>
              <Button
                title="Open settings"
                variant="link"
                onPress={() =>
                  void Linking.openSettings().catch(() =>
                    Alert.alert('Open Settings on this device to allow notifications.'),
                  )
                }
              />
            </>
          )}
        </>
      )}
    </Card>
  )
}

function removeCopy(file: File) {
  try {
    if (file.exists && file.uri.startsWith(Paths.cache.uri + (Paths.cache.uri.endsWith('/') ? '' : '/')))
      file.delete()
  } catch {
    /* The system can evict cached copies. */
  }
}

function Records() {
  const { s, photos, now, restore, undo, pilot } = useSummit()
  const [include, setInclude] = useState(false)
  const [pending, setPending] = useState(false)
  const mounted = useRef(true)
  const count = Object.keys(photos).length
  const hasPrior = !!device().get('prior')
  const hasRecovery = device().hasRecovery()
  const needsPilot = () =>
    Alert.alert(
      'Custom challenges required',
      'Open this backup in a Summit build with the challenge pilot enabled. Your records are unchanged.',
    )
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  async function share(format: 'json' | 'csv' | 'recovery') {
    if (pending) return
    setPending(true)
    const json = format !== 'csv'
    const recovery = format === 'recovery'
    const prefix = recovery ? 'Summit-before-upgrade-' : 'Summit-'
    const file = new File(Paths.cache, prefix + now + '-' + Date.now() + (json ? '.json' : '.csv'))
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Sharing is unavailable on this device.')
        return
      }
      file.create()
      if (recovery) {
        await file.write(device().recoveryBackup())
      } else if (json) {
        // Read one image at a time from SQLite, without duplicating the entire album in memory.
        await file.write(backupPrefix(s))
        if (include) {
          let separator = ''
          for (const id of Object.keys(photos)) {
            if (!mounted.current) return
            const content = photos[id]
            if (!content) throw new Error('Missing photo')
            await file.write(separator + JSON.stringify(id) + ':' + JSON.stringify(content), {
              append: true,
            })
            separator = ','
          }
        }
        await file.write('}}', { append: true })
      } else {
        await file.write(csv(s))
      }
      if (!mounted.current) return
      await Sharing.shareAsync(file.uri, {
        mimeType: json ? 'application/json' : 'text/csv',
        UTI: json ? 'public.json' : 'public.comma-separated-values-text',
        dialogTitle: recovery
          ? 'Save pre-upgrade records'
          : json
            ? 'Save Summit backup'
            : 'Save activity log',
      })
    } catch {
      Alert.alert('Couldn’t export the file', 'Check the free space on this phone and try again.')
    } finally {
      // Android can return from its share chooser before the recipient reads the attachment.
      if (Platform.OS === 'android') setTimeout(() => removeCopy(file), 60_000)
      else removeCopy(file)
      setPending(false)
    }
  }

  async function importFile() {
    if (pending) return
    setPending(true)
    let file: File | undefined
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain'],
        copyToCacheDirectory: true,
      })
      if (result.canceled) return
      file = new File(result.assets[0].uri)
      const parsed = backup((await file.text()).replace(/^\uFEFF/, ''))
      if (!mounted.current) return
      const details = restoreSummary(parsed.data, Object.keys(parsed.photos).length, pilot)
      if (details === null) return needsPilot()
      const downgrade = s.version === 4 && parsed.data.version === 3
      Alert.alert(
        'Replace this phone’s records?',
        details +
          (downgrade
            ? '\n\nThis older backup will remove custom challenges. Export a current backup first.'
            : '') +
          '\n\nImported data replaces your current records. Photos for matching attempts are kept unless replaced. Summit saves one undo point, replacing any earlier one.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: () => {
              if (!mounted.current) return
              try {
                restore(parsed.data, parsed.photos)
              } catch {
                Alert.alert(
                  'Couldn’t restore the backup',
                  'Check that the photos match the challenges and that there’s enough space on this phone.',
                )
              }
            },
          },
        ],
      )
    } catch {
      Alert.alert(
        'Couldn’t read that backup',
        'Choose a Summit JSON backup made on the web or in the mobile app.',
      )
    } finally {
      if (file) removeCopy(file)
      setPending(false)
    }
  }

  function confirmUndo() {
    try {
      if (!pilot && JSON.parse(device().get('prior') ?? '{}').version === 4) return needsPilot()
    } catch {
      Alert.alert('Couldn’t read the restore point', 'Your current records are unchanged.')
      return
    }
    Alert.alert(
      'Undo the last restore?',
      'This returns all records and photos to the moment before your last import. Changes made since then will be lost. This can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Undo restore',
          style: 'destructive',
          onPress: () => {
            try {
              undo()
            } catch {
              Alert.alert('Couldn’t undo the restore', 'Your current records are unchanged.')
            }
          },
        },
      ],
    )
  }

  return (
    <Card>
      <View style={styles.row}>
        <HardDrive size={20} color={C.acid} />
        <Txt bold size={19}>
          Backups & transfer
        </Txt>
      </View>
      <Txt color={C.muted} size={14}>
        Your records live on this phone. Save a JSON backup before switching phones or removing the app. The
        file includes journal entries and is readable by anyone who has it.
      </Txt>
      {count > 0 && (
        <View style={styles.line}>
          <Txt size={15} style={{ flex: 1 }}>
            Include progress photos ({count})
          </Txt>
          <Switch
            accessibilityLabel="Include progress photos in the backup"
            value={include}
            onValueChange={setInclude}
            disabled={pending}
            trackColor={{ true: C.acid, false: C.line }}
          />
        </View>
      )}
      <Button
        title="Export JSON backup"
        variant="secondary"
        disabled={pending}
        onPress={() => void share('json')}
      />
      <Button
        title="Export activity log as CSV"
        variant="secondary"
        disabled={pending}
        onPress={() => void share('csv')}
      />
      {hasRecovery && (
        <>
          <View style={{ height: 1, backgroundColor: C.line }} />
          <Txt bold size={16}>
            Before the upgrade
          </Txt>
          <Txt size={14} color={C.muted}>
            This separate copy includes your records and journal from before the latest upgrade to custom
            challenges. It excludes photos and later changes. Exporting it leaves today’s records in place.
          </Txt>
          <Button
            title="Export pre-upgrade JSON"
            variant="secondary"
            disabled={pending}
            onPress={() => void share('recovery')}
          />
        </>
      )}
      <View style={{ height: 1, backgroundColor: C.line }} />
      <Txt size={14} color={C.muted}>
        Restore a JSON backup from Summit on the web or another phone. You’ll review the contents before
        replacing your records.
      </Txt>
      <Button
        title="Choose backup to restore"
        variant="secondary"
        disabled={pending}
        onPress={() => void importFile()}
      />
      {hasPrior && (
        <>
          <Txt size={14} color={C.muted}>
            You can return to the records and photos saved just before your last import.
          </Txt>
          <Button title="Undo last restore" variant="danger" disabled={pending} onPress={confirmUndo} />
        </>
      )}
    </Card>
  )
}

export function Settings() {
  const { s } = useSummit()
  return (
    <>
      <Profile key={JSON.stringify([s.profile, s.diet, s.book, s.rollover])} />
      <Reminder />
      <Records />
    </>
  )
}

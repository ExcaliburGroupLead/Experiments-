import { useState } from 'react'
import { Alert, Platform, View } from 'react-native'
import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { taskCalendar } from '../lib/core/calendar'
import type { DayTask } from '../lib/core/planner'
import { Button, C, Txt } from './ui'

function clearFile(file: File) {
  try {
    if (file.exists) file.delete()
  } catch {
    // The system may already have evicted the cache entry.
  }
}

export function CalendarExport({ task }: { task: DayTask }) {
  const [sharing, setSharing] = useState(false)
  async function share() {
    if (sharing) return
    setSharing(true)
    let copy: File | undefined
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Calendar file sharing is unavailable on this device.')
        return
      }
      const now = new Date()
      const calendar = taskCalendar(task, now)
      const file = new File(Paths.cache, 'Summit-' + task.day + '-' + now.getTime() + '.ics')
      file.create()
      copy = file
      await file.write(calendar)
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/calendar',
        UTI: 'com.apple.ical.ics',
        dialogTitle: 'Share calendar copy',
      })
    } catch {
      Alert.alert(
        'Couldn’t share this calendar file',
        'Check the task time and available storage, then try again.',
      )
    } finally {
      if (copy) {
        // Android may resolve its share chooser before the receiving app opens the file.
        if (Platform.OS === 'android') setTimeout(clearFile, 60_000, copy)
        else clearFile(copy)
      }
      setSharing(false)
    }
  }
  return (
    <View style={{ gap: 3 }}>
      <View style={{ alignSelf: 'flex-start' }}>
        <Button
          variant="link"
          title={sharing ? 'Sharing…' : 'Share calendar file (.ics)'}
          disabled={sharing}
          onPress={share}
        />
      </View>
      <Txt size={13} color={C.muted}>
        Import a copy with the title and local time. Your calendar controls the 10-minute reminder. Changes
        won’t sync.
      </Txt>
    </View>
  )
}

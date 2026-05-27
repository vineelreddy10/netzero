import { useState, useEffect } from 'react'
import type { ProgressData } from '../lib/realtime'
import { realtimeClient, COMPLETED_STATUSES } from '../lib/realtime'

export function useRealtimeTask(taskId: string | null) {
  const [progress, setProgress] = useState<ProgressData | null>(null)
  const [completed, setCompleted] = useState(false)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    // Connect the socket on mount (idempotent — no-op if already connected)
    realtimeClient.connect()

    const unsub = realtimeClient.subscribeToStore(() => {
      // Keep connection status in React state so components re-render
      setIsConnected(realtimeClient.connected)

      if (!taskId) return
      const tasks = realtimeClient.getTasks()
      const task = tasks[taskId]
      if (task) {
        setProgress(task)
        if (COMPLETED_STATUSES.includes(task.status as any)) {
          setCompleted(true)
        }
      }
    })

    return unsub
  }, [taskId])

  return { progress, completed, isConnected }
}

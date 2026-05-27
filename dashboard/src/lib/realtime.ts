import { io, Socket } from 'socket.io-client'

export const TASK_STATUS = {
  QUEUED: 'Queued',
  PROCESSING: 'Processing',
  SUCCESS: 'Success',
  FAILED: 'Failed',
} as const
export type TaskStatus = (typeof TASK_STATUS)[keyof typeof TASK_STATUS]
export const COMPLETED_STATUSES: readonly TaskStatus[] = [TASK_STATUS.SUCCESS, TASK_STATUS.FAILED]

export interface ProgressData {
  percent: number
  title?: string
  description?: string
  status?: TaskStatus
  task_id?: string
  doc_name?: string
}

class RealtimeClient {
  private socket: Socket | null = null
  private tasks: Record<string, ProgressData> = {}
  private listeners: Set<() => void> = new Set()
  private _connected = false

  get connected() { return this._connected }

  getTasks() { return this.tasks }

  subscribeToStore(listener: () => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notifyListeners() { this.listeners.forEach(fn => fn()) }

  removeTask(taskId: string) {
    if (this.tasks[taskId]) { delete this.tasks[taskId]; this.notifyListeners() }
  }

  connect() {
    if (this.socket?.connected) return

    const port = (window as any).socketio_port || 9000
    const url = `${window.location.protocol}//${window.location.hostname}:${port}`

    this.socket = io(url, {
      withCredentials: true,
      reconnectionAttempts: 10,
      transports: ['polling', 'websocket'],
    })

    this.socket.on('connect', () => { this._connected = true; this.notifyListeners() })
    this.socket.on('disconnect', () => { this._connected = false; this.notifyListeners() })
    this.socket.on('connect_error', () => { this._connected = false; this.notifyListeners() })

    this.socket.onAny((_event: string, data: Record<string, unknown>) => {
      const t = data?.task_id as string
      if (!t) return
      this.tasks = { ...this.tasks, [t]: {
        percent: (data.percent as number) || 0,
        description: (data.description as string) || '',
        status: (data.status as TaskStatus) || TASK_STATUS.PROCESSING,
        task_id: t,
        doc_name: (data.doc_name as string) || '',
      }}
      this.notifyListeners()
    })
  }
}

export const realtimeClient = new RealtimeClient()

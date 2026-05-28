import { useEffect } from 'react'
import { useFrappeGetCall, useFrappePostCall } from 'frappe-react-sdk'

interface ImpersonationStatus {
  is_impersonating: boolean
  actor?: string
  target_user?: string
  actor_name?: string
  target_name?: string
}

interface FrappeResponse<T> {
  message: T
}

export default function ImpersonationBanner() {
  const { data, mutate } = useFrappeGetCall<FrappeResponse<ImpersonationStatus>>(
    'netzero.api.endpoints.get_impersonation_status',
    undefined,
    'impersonation_status',
    { revalidateOnFocus: false },
  )

  const { call: endCall, loading: exiting } = useFrappePostCall<FrappeResponse<{ status: string }>>(
    'netzero.api.endpoints.end_impersonation',
  )

  useEffect(() => {
    const interval = setInterval(() => {
      mutate()
    }, 30_000)
    return () => clearInterval(interval)
  }, [mutate])

  const status = data?.message
  if (!status?.is_impersonating) return null

  const handleExit = async () => {
    try {
      await endCall({})
      window.location.reload()
    } catch (err) {
      console.error('Failed to end impersonation:', err)
    }
  }

  return (
    <div style={styles.banner}>
      <div style={styles.content}>
        <span style={styles.icon} aria-hidden="true">&#9888;</span>
        <div style={styles.textGroup}>
          <span style={styles.mainText}>
            Impersonating: {status.target_name || status.target_user}
          </span>
          <span style={styles.actorText}>
            by {status.actor_name || status.actor}
          </span>
        </div>
        <button
          style={exiting ? { ...styles.exitBtn, ...styles.exitBtnDisabled } : styles.exitBtn}
          onClick={handleExit}
          disabled={exiting}
        >
          {exiting ? 'Exiting...' : 'Exit Impersonation'}
        </button>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  banner: {
    position: 'sticky',
    top: 0,
    zIndex: 200,
    backgroundColor: 'var(--warning-bg)',
    borderBottom: '1.5px solid oklch(80% 0.15 85)',
    fontFamily: 'var(--font-body)',
  },
  content: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--space-3)',
    padding: 'var(--space-3) var(--space-6)',
    maxWidth: 960,
    margin: '0 auto',
  },
  icon: {
    fontSize: '1.125rem',
    lineHeight: 1,
    flexShrink: 0,
    color: 'var(--warning)',
  },
  textGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    flex: 1,
  },
  mainText: {
    fontSize: '0.8125rem',
    fontWeight: 600,
    color: 'var(--fg-strong)',
    lineHeight: 1.3,
  },
  actorText: {
    fontSize: '0.75rem',
    color: 'var(--muted)',
    lineHeight: 1.3,
  },
  exitBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--space-1) var(--space-3)',
    border: '1.5px solid var(--danger)',
    borderRadius: 'var(--radius-sm)',
    backgroundColor: 'var(--danger)',
    color: '#ffffff',
    fontFamily: 'var(--font-body)',
    fontSize: '0.75rem',
    fontWeight: 500,
    lineHeight: 1.4,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    transition: 'opacity 0.15s ease',
  },
  exitBtnDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
}

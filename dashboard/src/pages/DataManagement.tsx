import { useState, useRef, useCallback, useEffect } from 'react'
import { useUploadFile, useUploadList, useDataQuality } from '../hooks/useDataUpload'
import { useDownloadTemplate } from '../hooks/useTemplate'
import './DataManagement.css'

export default function DataManagement() {
  const [activeTab, setActiveTab] = useState<'upload' | 'ai'>('upload')
  const [isDragOver, setIsDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [reportingYear, setReportingYear] = useState(String(new Date().getFullYear()))
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragCounter = useRef(0)
  const [toasts, setToasts] = useState<{ id: string; uploadName: string; status: string; description: string }[]>([])

  const { call: uploadFile } = useUploadFile()
  const {
    data: uploads,
    mutate: refreshUploads,
    error: listError,
    isLoading: listLoading,
  } = useUploadList()
  const { data: quality } = useDataQuality()
  const { download } = useDownloadTemplate()

  // Poll every 2s and update toast statuses from the upload list
  useEffect(() => {
    if (toasts.length === 0) return
    const interval = setInterval(() => refreshUploads(), 2000)
    return () => clearInterval(interval)
  }, [toasts.length, refreshUploads])

  // Sync toast statuses from upload list
  useEffect(() => {
    if (!uploads || toasts.length === 0) return
    setToasts(prev => prev.map(t => {
      const u = (uploads as any[]).find((x: any) => x.name === t.uploadName)
      if (!u) return t
      return { ...t, status: u.status, description: u.status === 'Processed' ? 'Done' : u.status === 'Failed' ? 'Failed' : t.description }
    }))
  }, [uploads])

  // Auto-dismiss completed toasts after 5s
  useEffect(() => {
    const completed = toasts.filter(t => t.status === 'Processed' || t.status === 'Failed')
    if (completed.length === 0) return
    const timer = setTimeout(() => {
      setToasts(prev => prev.filter(t => completed.find(c => c.id === t.id) === undefined))
    }, 5000)
    return () => clearTimeout(timer)
  }, [toasts])

  const dismissToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
        alert('Please upload an Excel (.xlsx) or CSV file.')
        return
      }
      const toastId = Date.now().toString()
      setToasts(prev => [...prev, { id: toastId, uploadName: '', status: 'Queued', description: 'Uploading...' }])
      setUploading(true)
      try {
        const result = await uploadFile(file, file.name, reportingYear)
        const uploadName = result?.message?.data_upload || result?.data_upload || ''
        setToasts(prev => prev.map(t => t.id === toastId ? { ...t, uploadName, description: 'Queued — processing in background...' } : t))
        refreshUploads()
      } catch (err) {
        console.error('Upload error:', err)
        setToasts(prev => prev.map(t => t.id === toastId ? { ...t, status: 'Failed', description: 'Upload failed' } : t))
      } finally {
        setUploading(false)
      }
    },
    [uploadFile, refreshUploads, reportingYear],
  )

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current++
    setIsDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounter.current--
    if (dragCounter.current <= 0) {
      dragCounter.current = 0
      setIsDragOver(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    dragCounter.current = 0
    const files = e.dataTransfer.files
    if (files.length > 0) handleFile(files[0])
  }

  const handleBrowseClick = () => {
    fileInputRef.current?.click()
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files.length > 0) handleFile(files[0])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const getStatusBadge = (status: string) => {
    const config: Record<string, { class: string; label: string }> = {
      Processed: { class: 'badge badge-success', label: 'Processed' },
      Failed: { class: 'badge badge-danger', label: 'Failed' },
      Processing: { class: 'badge badge-info', label: 'Processing' },
      Draft: { class: 'badge badge-neutral', label: 'Draft' },
    }
    const matched = config[status] || {
      class: 'badge badge-neutral',
      label: status,
    }
    return <span className={matched.class}>{matched.label}</span>
  }

  const getFileExtension = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase() || 'file'
    return ext === 'xlsx' || ext === 'xls' ? '.xlsx' : ext === 'csv' ? '.csv' : '.file'
  }

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Data Management</h1>
        <p className="page-description">
          Upload emissions data via Excel spreadsheets. Track file history and
          classify Scope 3 spend.
        </p>
      </div>

      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map(t => (
            <div key={t.id} className={`toast toast-${t.status.toLowerCase()}`}>
              <div className="toast-body">
                <span className="toast-icon">
                  {t.status === 'Processed' ? '✓' : t.status === 'Failed' ? '✗' : '◌'}
                </span>
                <span className="toast-msg">
                  {t.uploadName || 'Upload'} — {t.description}
                </span>
              </div>
              <button className="toast-close" onClick={() => dismissToast(t.id)}>×</button>
            </div>
          ))}
        </div>
      )}

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => setActiveTab('upload')}
        >
          Upload &amp; Files
        </button>
        <button
          className="tab"
          onClick={() => setActiveTab('ai')}
          style={{ opacity: 0.5, cursor: 'not-allowed' }}
          disabled
        >
          AI Classification{' '}
          <span
            className="badge badge-info"
            style={{ marginLeft: 8, fontSize: '0.65rem' }}
          >
            Coming Soon
          </span>
        </button>
      </div>

      <div className="grid-2" style={{ marginBottom: 'var(--space-10)' }}>
        <div>
          <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
            <h2 className="card-title" style={{ marginBottom: 'var(--space-4)' }}>
              Upload Data
            </h2>
            <div style={{ marginBottom: 'var(--space-4)' }}>
              <label style={{ display: 'block', marginBottom: 'var(--space-2)', fontSize: '0.875rem', fontWeight: 500 }}>
                Reporting Year
              </label>
              <input
                type="number"
                min={2020}
                max={2050}
                defaultValue={new Date().getFullYear()}
                onChange={(e) => setReportingYear(e.target.value)}
                style={{
                  width: 120,
                  padding: '8px 12px',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.875rem',
                }}
              />
            </div>
            <div
              className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {uploading ? (
                <div style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--muted)' }}>
                  Uploading file...
                </div>
              ) : (
                <>
                  <div className="upload-icon">
                    <svg
                      viewBox="0 0 24 24"
                      width="24"
                      height="24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                  </div>
                  <h3>{uploading ? 'Uploading...' : 'Drag &amp; drop your Excel file'}</h3>
                  <p>Supports .xlsx and .csv files with emissions data</p>
                  <div
                    style={{
                      display: 'flex',
                      gap: 'var(--space-3)',
                      justifyContent: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <button
                      className="btn btn-primary"
                      onClick={handleBrowseClick}
                      disabled={uploading}
                    >
                      {uploading ? 'Processing...' : 'Browse Files'}
                    </button>
                    <button className="btn btn-ghost" onClick={download}>
                      <svg
                        viewBox="0 0 24 24"
                        width="16"
                        height="16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ marginRight: 6 }}
                      >
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 10 12 15 17 10" />
                        <line x1="12" y1="15" x2="12" y2="3" />
                      </svg>
                      Download Template
                    </button>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".xlsx,.csv"
                    onChange={handleInputChange}
                    hidden
                  />
                  <p className="upload-hint">
                    Max file size: 50MB. Use our template for best results.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Uploaded Files</h2>
            </div>
            <div className="table-container">
              <table className="file-table">
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Status</th>
                    <th>Records</th>
                    <th>CO2e (kg)</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {listLoading && (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          textAlign: 'center',
                          padding: '2rem',
                          color: 'var(--muted)',
                        }}
                      >
                        Loading...
                      </td>
                    </tr>
                  )}
                  {listError && !listLoading && (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          textAlign: 'center',
                          padding: '2rem',
                          color: 'var(--danger)',
                        }}
                      >
                        Failed to load files. Please try again.
                      </td>
                    </tr>
                  )}
                  {!listLoading &&
                    !listError &&
                    uploads &&
                    uploads.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          style={{
                            textAlign: 'center',
                            padding: '2rem',
                            color: 'var(--muted)',
                          }}
                        >
                          No files uploaded yet. Drop an Excel file above to get
                          started.
                        </td>
                      </tr>
                    )}
                  {!listLoading &&
                    !listError &&
                    uploads?.map((upload) => (
                      <tr key={upload.name}>
                        <td>
                          <div className="file-name">
                            <div className="file-icon">
                              {getFileExtension(upload.title || '')}
                            </div>
                            <div>
                              <div
                                style={{
                                  fontWeight: 500,
                                  fontSize: '0.875rem',
                                }}
                              >
                                {upload.title}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>{getStatusBadge(upload.status)}</td>
                        <td>{upload.total_records || 0}</td>
                        <td className="text-mono">
                          {upload.total_co2e
                            ? Number(upload.total_co2e).toFixed(2)
                            : '-'}
                        </td>
                        <td>
                          {formatDate(
                            (upload as Record<string, unknown>)
                              .creation as string,
                          ) || formatDate(upload.created_at)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Data Quality</h2>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-4)',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.875rem',
                    marginBottom: 'var(--space-1)',
                  }}
                >
                  <span>Scope 1 — Direct Emissions</span>
                  <span
                    className="text-mono"
                    style={{ fontSize: '0.8125rem' }}
                  >
                    {quality?.scope_1_pct ?? 0}%
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${quality?.scope_1_pct ?? 0}%`,
                      background: 'var(--success)',
                    }}
                  />
                </div>
              </div>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.875rem',
                    marginBottom: 'var(--space-1)',
                  }}
                >
                  <span>Scope 2 — Purchased Energy</span>
                  <span
                    className="text-mono"
                    style={{ fontSize: '0.8125rem' }}
                  >
                    {quality?.scope_2_pct ?? 0}%
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${quality?.scope_2_pct ?? 0}%`,
                      background:
                        quality?.scope_2_pct &&
                        quality.scope_2_pct > 80
                          ? 'var(--success)'
                          : 'var(--warning)',
                    }}
                  />
                </div>
              </div>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.875rem',
                    marginBottom: 'var(--space-1)',
                  }}
                >
                  <span>Scope 3 — Value Chain</span>
                  <span
                    className="text-mono"
                    style={{ fontSize: '0.8125rem' }}
                  >
                    {quality?.scope_3_pct ?? 0}%
                  </span>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${quality?.scope_3_pct ?? 0}%`,
                      background:
                        quality?.scope_3_pct &&
                        quality.scope_3_pct > 40
                          ? 'var(--success)'
                          : quality?.scope_3_pct &&
                              quality.scope_3_pct > 20
                            ? 'var(--warning)'
                            : 'var(--danger)',
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

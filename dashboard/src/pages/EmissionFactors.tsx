import { useState, useRef, useCallback, useEffect } from 'react'
import { useFactorList, useFactorUpload, useFactorDeleteAll, useDatasetList, useDatasetUpload, useDatasetActivate } from '../hooks/useEmissionFactors'
import type { EmissionFactorListItem, EmissionFactorDataset } from '../types/emission'
import './DataManagement.css'
import './EmissionFactors.css'

const ALL_COLUMNS = [
  { key: 'year', label: 'Year', default: true },
  { key: 'factor_id', label: 'Factor ID', default: true },
  { key: 'scope', label: 'Scope', default: true },
  { key: 'level_1', label: 'Level 1', default: true },
  { key: 'level_2', label: 'Level 2', default: false },
  { key: 'level_3', label: 'Level 3', default: false },
  { key: 'level_4', label: 'Level 4', default: false },
  { key: 'column_text', label: 'Column Text', default: false },
  { key: 'uom', label: 'UOM', default: true },
  { key: 'ghg_unit', label: 'GHG Unit', default: true },
  { key: 'conversion_factor', label: 'Conversion Factor', default: true },
  { key: 'creation', label: 'Created', default: false },
] as const

const STORAGE_KEY = 'ef-columns-visibility'

const LIMIT = 50

export default function EmissionFactors() {
  const [isDragOver, setIsDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragCounter = useRef(0)
  const columnMenuRef = useRef<HTMLDivElement>(null)

  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) return new Set(JSON.parse(stored))
    } catch { }
    return new Set(ALL_COLUMNS.filter((c) => c.default).map((c) => c.key))
  })
  const [columnMenuOpen, setColumnMenuOpen] = useState(false)

  const toggleColumn = (key: string) => {
    setVisibleColumns((prev) => {
      const updated = new Set(prev)
      if (updated.has(key)) updated.delete(key)
      else updated.add(key)
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...updated]))
      return updated
    })
  }

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (columnMenuRef.current && !columnMenuRef.current.contains(e.target as Node)) {
        setColumnMenuOpen(false)
      }
    }
    if (columnMenuOpen) {
      document.addEventListener('mousedown', handler)
      return () => document.removeEventListener('mousedown', handler)
    }
  }, [columnMenuOpen])

  const renderCell = (factor: EmissionFactorListItem, key: string) => {
    switch (key) {
      case 'year':
        return factor.year
      case 'factor_id':
        return <span className="text-mono">{factor.factor_id}</span>
      case 'scope':
        return getScopeBadge(factor.scope)
      case 'level_1':
        return factor.level_1
      case 'level_2':
        return factor.level_2 || '-'
      case 'level_3':
        return factor.level_3 || '-'
      case 'level_4':
        return (factor as Record<string, unknown>).level_4 as string || '-'
      case 'column_text':
        return (factor as Record<string, unknown>).column_text as string || '-'
      case 'uom':
        return factor.uom
      case 'ghg_unit':
        return factor.ghg_unit
      case 'conversion_factor':
        return factor.conversion_factor != null
          ? Number(factor.conversion_factor).toFixed(6)
          : '-'
      case 'creation':
        return formatDate(factor.creation)
      default:
        return '-'
    }
  }

  const visibleCount = visibleColumns.size

  const [yearFilter, setYearFilter] = useState('')
  const [scopeFilter, setScopeFilter] = useState('')
  const [page, setPage] = useState(0)
  const [uploadYear, setUploadYear] = useState(String(new Date().getFullYear()))

  const { call: uploadFile } = useFactorUpload()
  const { call: deleteAll, loading: deleting } = useFactorDeleteAll()

  // ── Dataset state ──
  const [datasetSectionOpen, setDatasetSectionOpen] = useState(true)
  const [datasetDragOver, setDatasetDragOver] = useState(false)
  const [datasetUploading, setDatasetUploading] = useState(false)
  const [datasetName, setDatasetName] = useState('')
  const datasetFileInputRef = useRef<HTMLInputElement>(null)
  const datasetDragCounter = useRef(0)

  const {
    data: datasetData,
    error: datasetError,
    isLoading: datasetLoading,
    mutate: refreshDatasets,
  } = useDatasetList()

  const { call: datasetUpload } = useDatasetUpload()
  const { call: activateDataset } = useDatasetActivate()

  const datasets: EmissionFactorDataset[] = datasetData?.message?.datasets ?? []

  const {
    data: rawData,
    error: listError,
    isLoading: listLoading,
    isValidating: listValidating,
    mutate: refreshList,
  } = useFactorList(
    yearFilter || undefined,
    scopeFilter || undefined,
    undefined,
    LIMIT,
    page * LIMIT,
  )

  const isFilterChanging = listValidating && !listLoading

  const factors = rawData?.message?.factors ?? []
  const totalCount = rawData?.message?.total_count ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / LIMIT))

  const availableYears = rawData?.message?.available_years ?? []

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
        alert('Please upload an Excel (.xlsx) or CSV file.')
        return
      }
      setUploading(true)
      try {
        await uploadFile(file, uploadYear)
        refreshList()
      } catch (err) {
        console.error('Upload error:', err)
        alert('Upload failed. Check console for details.')
      } finally {
        setUploading(false)
      }
    },
    [uploadFile, uploadYear],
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

  const handleDeleteAll = async () => {
    if (!window.confirm(`Delete all ${totalCount} emission factors? This cannot be undone.`)) return
    try {
      await deleteAll({} as Record<string, string>)
      setPage(0)
      refreshList()
    } catch (err) {
      console.error('Delete all error:', err)
      alert('Failed to delete emission factors.')
    }
  }

  const handleDatasetFile = useCallback(
    async (file: File) => {
      if (!file.name.match(/\.(xlsx|xls|csv)$/i)) {
        alert('Please upload an Excel (.xlsx) or CSV file.')
        return
      }
      if (!datasetName.trim()) {
        const entered = window.prompt('Enter a dataset name (e.g. "UK Government 2025"):')
        if (!entered?.trim()) return
        setDatasetName(entered.trim())
      }
      setDatasetUploading(true)
      try {
        const name = datasetName.trim() || `Dataset ${new Date().toISOString().slice(0, 10)}`
        await datasetUpload(file, name)
        refreshDatasets()
        refreshList()
      } catch (err) {
        console.error('Dataset upload error:', err)
        alert('Dataset upload failed. Check console for details.')
      } finally {
        setDatasetUploading(false)
      }
    },
    [datasetUpload, datasetName, refreshDatasets, refreshList],
  )

  const handleDatasetDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDatasetDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    datasetDragCounter.current++
    setDatasetDragOver(true)
  }

  const handleDatasetDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    datasetDragCounter.current--
    if (datasetDragCounter.current <= 0) {
      datasetDragCounter.current = 0
      setDatasetDragOver(false)
    }
  }

  const handleDatasetDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDatasetDragOver(false)
    datasetDragCounter.current = 0
    const files = e.dataTransfer.files
    if (files.length > 0) handleDatasetFile(files[0])
  }

  const handleActivate = async (dataset: string, year: string) => {
    if (!window.confirm(`Activate "${dataset}" for ${year}? This will deactivate all other datasets for this year.`)) return
    try {
      await activateDataset({ dataset, year } as Record<string, string>)
      refreshDatasets()
    } catch (err) {
      console.error('Activate error:', err)
      alert('Failed to activate dataset.')
    }
  }

  const handleViewFactors = () => {
    setDatasetSectionOpen(false)
  }

  const handleYearFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setYearFilter(e.target.value)
    setPage(0)
  }

  const handleScopeFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setScopeFilter(e.target.value)
    setPage(0)
  }

  const handlePrevPage = () => {
    setPage((p) => Math.max(0, p - 1))
  }

  const handleNextPage = () => {
    setPage((p) => Math.min(totalPages - 1, p + 1))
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

  const getScopeBadge = (scope: string) => {
    const config: Record<string, string> = {
      'Scope 1': 'badge badge-danger',
      'Scope 2': 'badge badge-warning',
      'Scope 3': 'badge badge-info',
    }
    return <span className={config[scope] || 'badge badge-neutral'}>{scope}</span>
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Emission Factors</h1>
        <p className="page-description">
          Upload and manage emission factor reference data. Factors are used to
          calculate CO2e emissions from consumption data.
        </p>
      </div>

      {/* ── Dataset Section ── */}
      <div className="card" style={{ marginBottom: 'var(--space-8)' }}>
        <div
          className="dataset-card-header"
          onClick={() => setDatasetSectionOpen((prev) => !prev)}
          style={{ padding: 'var(--space-4)' }}
        >
          <h2 className="card-title" style={{ margin: 0 }}>
            <svg
              className={`dataset-collapse-icon ${datasetSectionOpen ? 'open' : ''}`}
              viewBox="0 0 16 16"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ marginRight: 'var(--space-2)' }}
            >
              <path d="M6 4l4 4-4 4" />
            </svg>
            Emission Factor Datasets
          </h2>
          {!datasetLoading && (
            <span className="text-mono" style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
              {datasets.length} dataset{datasets.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {datasetSectionOpen && (
          <>
            {/* Dataset Upload Zone */}
            <div style={{ padding: '0 var(--space-4) var(--space-4)' }}>
              {datasetUploading ? (
                <div style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--muted)' }}>
                  Processing... refreshing shortly.
                </div>
              ) : (
                <div
                  className={`upload-zone ${datasetDragOver ? 'drag-over' : ''}`}
                  onDragEnter={handleDatasetDragEnter}
                  onDragOver={handleDatasetDragOver}
                  onDragLeave={handleDatasetDragLeave}
                  onDrop={handleDatasetDrop}
                >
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
                  <h3>Upload New Dataset</h3>
                  <p>
                    Drag and drop a UK Government GHG Conversion Factors spreadsheet (CSV or Excel)
                  </p>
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
                      onClick={() => datasetFileInputRef.current?.click()}
                      disabled={datasetUploading}
                    >
                      {datasetUploading ? 'Processing...' : 'Select File'}
                    </button>
                  </div>
                  <input
                    ref={datasetFileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    hidden
                    onChange={(e) => {
                      const files = e.target.files
                      if (files && files.length > 0) handleDatasetFile(files[0])
                      if (datasetFileInputRef.current) datasetFileInputRef.current.value = ''
                    }}
                  />
                </div>
              )}
            </div>

            {/* Dataset Table */}
            <div style={{ padding: 0, overflow: 'hidden' }}>
              <table className="file-table dataset-table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th>Dataset Name</th>
                    <th>Reporting Year</th>
                    <th>Published Date</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {datasetLoading && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
                        Loading datasets...
                      </td>
                    </tr>
                  )}
                  {datasetError && !datasetLoading && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--danger)' }}>
                        Failed to load datasets.
                      </td>
                    </tr>
                  )}
                  {!datasetLoading && !datasetError && datasets.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
                        No datasets found. Upload a spreadsheet to get started.
                      </td>
                    </tr>
                  )}
                  {!datasetLoading &&
                    !datasetError &&
                    datasets.map((ds) => (
                      <tr key={`${ds.dataset}_${ds.year}`}>
                        <td>
                          <div className="dataset-name-cell">
                            <div className="dataset-icon">
                              {ds.dataset.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <strong>{ds.dataset}</strong>
                              <br />
                              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                                {ds.factor_count.toLocaleString()} factors
                                {ds.active_count > 0 && ` (${ds.active_count.toLocaleString()} active)`}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="text-mono">{ds.year}</span>
                        </td>
                        <td className="text-xs">
                          {ds.last_imported
                            ? formatDate(ds.last_imported)
                            : '-'}
                        </td>
                        <td>
                          {ds.status === 'Active' ? (
                            <span className="badge badge-success">{ds.status}</span>
                          ) : (
                            <span className="badge badge-neutral">{ds.status}</span>
                          )}
                        </td>
                        <td>
                          <div className="actions-cell" style={{ justifyContent: 'flex-end' }}>
                            {ds.status !== 'Active' && (
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleActivate(ds.dataset, ds.year)}
                              >
                                Activate
                              </button>
                            )}
                            <button
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleViewFactors()}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 'var(--space-2)',
                                fontSize: '0.8125rem',
                                fontWeight: 500,
                                color: 'var(--accent)',
                              }}
                            >
                              View Factors
                              <svg
                                viewBox="0 0 16 16"
                                width="14"
                                height="14"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                              >
                                <path d="M6 4l4 4-4 4" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="grid-2" style={{ marginBottom: 'var(--space-10)' }}>
        <div>
          <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
            <h2 className="card-title" style={{ marginBottom: 'var(--space-4)' }}>
              Upload Data
            </h2>

            <div className="form-row" style={{ marginBottom: 'var(--space-4)' }}>
              <label className="form-label" htmlFor="upload-year">
                Default Year
              </label>
              <input
                id="upload-year"
                className="input"
                type="number"
                min={2020}
                max={2050}
                value={uploadYear}
                onChange={(e) => setUploadYear(e.target.value)}
                disabled={uploading}
                style={{ maxWidth: 140 }}
              />
            </div>

            {uploading ? (
              <div style={{ textAlign: 'center', padding: 'var(--space-6)', color: 'var(--muted)' }}>
                Processing... refreshing shortly.
              </div>
            ) : (
              <div
                className={`upload-zone ${isDragOver ? 'drag-over' : ''}`}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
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
                <h3>{uploading ? 'Uploading...' : 'Drag & drop your Excel file'}</h3>
                <p>Supports .xlsx and .csv files with emission factor data</p>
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
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  hidden
                  onChange={handleInputChange}
                />
                <p className="upload-hint">
                  Max file size: 50MB. Factors are keyed by combination of scope,
                  level 1-4, and unit of measure.
                </p>
              </div>
            )
            }
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 'var(--space-4)' }}>
              File Format Guidance
            </h2>
            <div className="guidance-content">
              <p>
                Upload a spreadsheet with the following columns (exact headers
                required):
              </p>
              <ul className="guidance-list">
                <li>
                  <strong>Year</strong> — the reporting year (e.g. 2025)
                </li>
                <li>
                  <strong>Scope</strong> — "Scope 1", "Scope 2", or "Scope 3"
                </li>
                <li>
                  <strong>Level 1 / Level 2 / Level 3</strong> — hierarchical
                  category classification
                </li>
                <li>
                  <strong>Unit of Measure (UOM)</strong> — the physical unit of the
                  activity (e.g. kWh, litres, km)
                </li>
                <li>
                  <strong>GHG Unit</strong> — the unit of the resulting emission
                  (e.g. kgCO2e)
                </li>
                <li>
                  <strong>Conversion Factor</strong> — the numeric factor used to
                  convert activity data to GHG emissions
                </li>
              </ul>
              <p className="upload-hint">
                A sample template is available in the Emissions Management
                workspace on your Frappe instance.
              </p>
            </div>
          </div>
        </div>

        <div>
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Factors</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <span
                  className="text-mono"
                  style={{ fontSize: '0.75rem', color: 'var(--muted)' }}
                >
                  {totalCount.toLocaleString()} total
                </span>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={handleDeleteAll}
                  disabled={deleting || totalCount === 0}
                >
                  {deleting ? 'Deleting...' : 'Delete All'}
                </button>
              </div>
            </div>

            <div className="filters-row">
              <div className="filter-group">
                <label className="form-label" htmlFor="filter-year">
                  Year
                </label>
                <select
                  id="filter-year"
                  className="input"
                  value={yearFilter}
                  onChange={handleYearFilterChange}
                  style={{ maxWidth: 160 }}
                >
                  <option value="">All Years</option>
                  {availableYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label className="form-label" htmlFor="filter-scope">
                  Scope
                </label>
                <select
                  id="filter-scope"
                  className="input"
                  value={scopeFilter}
                  onChange={handleScopeFilterChange}
                  style={{ maxWidth: 160 }}
                >
                  <option value="">All Scopes</option>
                  <option value="Scope 1">Scope 1</option>
                  <option value="Scope 2">Scope 2</option>
                  <option value="Scope 3">Scope 3</option>
                </select>
              </div>
            </div>

            <div className="ef-columns-bar">
              <div className="ef-columns-dropdown" ref={columnMenuRef}>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => setColumnMenuOpen((prev) => !prev)}
                >
                  Columns ▾
                </button>
                {columnMenuOpen && (
                  <div className="ef-columns-menu">
                    {ALL_COLUMNS.map((col) => (
                      <label key={col.key} className="ef-column-option">
                        <input
                          type="checkbox"
                          checked={visibleColumns.has(col.key)}
                          onChange={() => toggleColumn(col.key)}
                        />
                        {col.label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="table-container">
              <table className="file-table">
                <thead>
                  <tr>
                    {ALL_COLUMNS.map((col) =>
                      visibleColumns.has(col.key) ? (
                        <th key={col.key}>{col.label}</th>
                      ) : null,
                    )}
                  </tr>
                </thead>
                <tbody>
                  {(listLoading || isFilterChanging) && (
                    <tr>
                      <td
                        colSpan={visibleCount}
                        style={{
                          textAlign: 'center',
                          padding: '2rem',
                          color: 'var(--muted)',
                        }}
                      >
                        {listLoading ? 'Loading...' : 'Filtering...'}
                      </td>
                    </tr>
                  )}
                  {listError && !listLoading && !isFilterChanging && (
                    <tr>
                      <td
                        colSpan={visibleCount}
                        style={{
                          textAlign: 'center',
                          padding: '2rem',
                          color: 'var(--danger)',
                        }}
                      >
                        Failed to load emission factors. Please try again.
                      </td>
                    </tr>
                  )}
                  {!listLoading && !listError && !isFilterChanging && factors.length === 0 && (
                    <tr>
                      <td
                        colSpan={visibleCount}
                        style={{
                          textAlign: 'center',
                          padding: '2rem',
                          color: 'var(--muted)',
                        }}
                      >
                        No emission factors found. Upload a spreadsheet to get
                        started.
                      </td>
                    </tr>
                  )}
                  {!listLoading &&
                    !listError &&
                    !isFilterChanging &&
                    factors.map((factor) => (
                      <tr key={factor.name}>
                        {ALL_COLUMNS.map((col) =>
                          visibleColumns.has(col.key) ? (
                            <td key={col.key}>{renderCell(factor, col.key)}</td>
                          ) : null,
                        )}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div className="pagination-bar">
              <button
                className="btn btn-secondary btn-sm"
                onClick={handlePrevPage}
                disabled={page === 0 || listLoading}
              >
                Previous
              </button>
              <span className="pagination-info">
                Page {page + 1} of {totalPages}
              </span>
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleNextPage}
                disabled={page >= totalPages - 1 || listLoading}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

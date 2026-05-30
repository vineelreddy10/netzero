# Emission Factors Dataset Section - Learnings

## What was done
Added dataset-level management to EmissionFactors.tsx (558 → 864 lines):

### Backend (netzero/api/)
- **emission_factors.py**: Added `list_datasets`, `upload_dataset`, `activate_dataset` endpoints wrapping FactorService
- **tasks.py**: Updated `process_ef_upload_background` to accept optional `dataset` param; delegates to `FactorService.import_factors()` when dataset provided

### Types (dashboard/src/types/emission.ts)
- `EmissionFactorDataset` — dataset, year, factor_count, active_count, last_imported, status
- `DatasetListResponse`, `DatasetUploadResponse`, `DatasetActivateResponse`

### Hooks (dashboard/src/hooks/useEmissionFactors.ts)
- `useDatasetList()` — GET list_datasets
- `useDatasetUpload()` — POST upload_dataset with file upload
- `useDatasetActivate()` — POST activate_dataset

### UI (dashboard/src/pages/EmissionFactors.tsx)
- Collapsible card ABOVE existing grid-2 layout
- Dataset upload zone (drag-drop .xlsx, matching existing upload-zone style)
- Dataset table: Name, Reporting Year, Published Date, Status, Actions
- Status badges: Active (badge-success), Inactive/Archived (badge-neutral)
- View Factors button (collapses dataset section, scrolls to factor list)
- Activate button for non-active datasets
- All existing functionality preserved

### CSS (dashboard/src/pages/EmissionFactors.css)
- dataset-table, dataset-name-cell, dataset-icon, actions-cell
- view-factors-link with hover arrow animation
- dataset-card-header with collapse chevron
- Responsive: hides Published Date column on mobile

## Key decisions
- Upload zone at top of dataset card (not replacing existing factor upload)
- Dataset name prompt on first upload, stored in state for session
- Status derived from active_count: > 0 → Active, else → Inactive (Archived is manual for now)
- Factor list API doesn't support dataset filter yet — View Factors collapses section as placeholder

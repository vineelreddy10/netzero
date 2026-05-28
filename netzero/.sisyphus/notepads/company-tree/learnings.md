## CompanyTree.tsx - Learnings

### Design System
- **tokens.css**: CSS variables for all colors (`--accent`, `--border`, `--fg`, etc.), spacing (`--space-1` through `--space-20`), radii, shadows
- **components.css**: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-sm`, `.badge`, `.badge-success`, `.badge-warning`, `.badge-danger`, `.badge-info`, `.badge-neutral`, `.card`, `.input`, `.table-container`, `.page-header`, `.page-title`, `.page-description`, `.grid-2/3/4`, `.stat`, `.progress-bar`
- **global.css**: Utility classes — `.flex`, `.flex-col`, `.items-center`, `.justify-between`, `.gap-*`, `.text-*`, `.font-*`, `.mt-*`, `.mb-*`, `.p-*`, `.w-full`, `.truncate`, `.hidden`
- **Badge-neutral** already existed in components.css line 424 — no need to add it

### Data Fetching Pattern
- `useFrappeGetCall<T>(endpoint, params, cacheKey, options)` for reads — follows `useEmissionFactors.ts` pattern
- `useFrappePostCall<T>(endpoint)` for writes — returns `{ call, loading, error, reset }`
- Fallback to mock data when API returns empty: `const companies = apiCompanies.length > 0 ? apiCompanies : MOCK_COMPANIES`

### Tree Rendering
- `flattenTree()` converts nested company tree into flat array with indent levels
- `parentConnections` tracks which indentation levels need vertical connector lines
- CSS pseudo-elements rendered via inline styles for dynamic connector line positioning
- `expandedIds` set + `expandedAncestors` computed set drives visibility filtering
- Search filters on flattened rows, then re-computes visible rows

### CSS Specificity
- Tree connector lines use inline `style={{ }}` for dynamic positioning (left, width based on indent)
- User sub-panel animated with `@keyframes slideDown`
- Group spacers use `!important` on table cell paddings (border-bottom: none is critical)
- Modal overlay uses backdrop-filter blur + fade animation

### Build
- Vite build: 18.39 kB JS, 8.93 kB CSS (gzipped: 4.81 kB, 2.27 kB)

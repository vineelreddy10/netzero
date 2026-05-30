# Settings Page - Learnings

## Patterns
- Hooks go in `src/hooks/useXxx.ts` with typed `FrappeResponse<T>` wrappers
- Component CSS goes in `src/pages/Xxx.css` with section-comment separators matching project style
- `useFrappeGetCall` ref: `hookName !== undefined ? \`cache_key_${var}\` : undefined`
- `useFrappePostCall` ref: `data = result.message` (not `result.data.message`)
- Form state pattern: `useState<Partial<Type>>({})` + `useEffect` to init from API data
- Dirty flag to track unsaved changes and prevent re-init on refetch

## Observations
- NetzeroSettings is a Singleton doctype, `frappe.get_single("Netzero Settings")`
- Backend rejects non-superadmin updates with `frappe.PermissionError`
- Company detail includes per-company settings (upload limits, factor dataset, reporting year)
- Existing tests that fail (`router.test.tsx`) are pre-existing due to missing FrappeProvider wrapper

## CompanyTree.tsx - Decisions

### Tree connector lines: inline styles vs CSS classes
**Decision**: Inline styles for dynamic positioning, CSS classes for static styling.  
**Rationale**: Connector lines require per-row calculated left/top/width offsets based on indent level and parentConnections array. Inline styles avoid generating hundreds of CSS classes. The `tree-line-v` CSS class remains for the pseudo-element approach when dynamic calculation isn't needed.

### User sub-panel: inline expansion vs modal
**Decision**: Inline expansion within the table cell using `user-count-pill` with toggle state.  
**Rationale**: Keeps context visible — users can see users while still viewing the company row. Modal would obscure the tree structure. Inline expansion with `slideDown` animation is more fluid.

### Group spacer labels
**Decision**: Insert spacer rows when transitioning between root company groups.  
**Rationale**: Helps visually separate large tree structures. Each root company gets a labeled section divider showing that company's subtree.

### Status badges: custom classes vs existing badge classes
**Decision**: Custom `.status-badge-*` classes mirror the `.badge-*` pattern but as dedicated status variants.  
**Rationale**: Status badges are semantically different from badges. They map cleanly to the four status states (Complete, In Progress, Pending, Setup) and can evolve independently without impacting `.badge-*` usage elsewhere.

### Mock data fallback
**Decision**: Use `MOCK_COMPANIES` with 3 levels of nesting when API returns empty.  
**Rationale**: Enables development and demo without backend. The `frappe-react-sdk` hooks handle loading/error states, so the component gracefully degrades.

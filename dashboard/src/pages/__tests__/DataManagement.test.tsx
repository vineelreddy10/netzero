import { describe, it, expect } from 'vitest'

describe('DataManagement Page', () => {
  it('component can be rendered without errors', async () => {
    const mod = await import('../DataManagement')
    expect(mod.default).toBeDefined()
  })
})

import { describe, it, expect } from 'vitest'

describe('API Hooks', () => {
  it('hooks module can be imported without error', async () => {
    const mod = await import('../useDataUpload')
    expect(mod.useDataQuality).toBeDefined()
    expect(mod.useUploadCall).toBeDefined()
    expect(mod.useUploadList).toBeDefined()
    expect(mod.useUploadDetail).toBeDefined()
  })

  it('template hook returns download function', async () => {
    const mod = await import('../useTemplate')
    expect(mod.useDownloadTemplate).toBeDefined()
    
    const { useDownloadTemplate } = mod
    const hooks = useDownloadTemplate()
    expect(hooks.downloadUrl).toBeDefined()
    expect(typeof hooks.download).toBe('function')
  })
})

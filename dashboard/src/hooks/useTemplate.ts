export function useDownloadTemplate() {
  const downloadUrl = '/api/method/netzero.api.endpoints.download_template'

  const download = () => {
    const anchor = document.createElement('a')
    anchor.href = downloadUrl
    anchor.download = 'carbon_data_template.xlsx'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  }

  return { download, downloadUrl }
}

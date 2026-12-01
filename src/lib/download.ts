/** Saves data to the user's device as a .json file. */
export function downloadJson(filename: string, data: unknown): void {
  const fileBlob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const fileUrl = URL.createObjectURL(fileBlob)
  // A hidden link that we "click" for the user, which makes the browser save the file
  const downloadLink = document.createElement('a')
  downloadLink.href = fileUrl
  downloadLink.download = filename
  downloadLink.click()
  URL.revokeObjectURL(fileUrl)
}

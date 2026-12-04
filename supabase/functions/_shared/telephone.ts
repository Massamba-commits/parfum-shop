export const normaliserTelephoneSenegal = (value: string): string | null => {
  const telephone = value.trim()
  if (!telephone || !/^[0-9+().\s-]+$/.test(telephone)) return null

  const compact = telephone.replace(/[\s().-]/g, '')
  const national = compact.startsWith('+221')
    ? compact.slice(4)
    : compact.startsWith('00221')
      ? compact.slice(5)
      : compact

  return /^[37]\d{8}$/.test(national) ? `+221${national}` : null
}

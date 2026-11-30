export const DEFAULT_SITE_ORIGIN = 'https://mskshahulbhaibiriyani.com'

export function normalizeSiteOrigin(): string {
  const envOrigin = import.meta.env.VITE_SITE_URL?.trim()
  const raw = envOrigin && envOrigin.length > 0 ? envOrigin : DEFAULT_SITE_ORIGIN
  return raw.replace(/\/+$/, '')
}

export function getBasePath(): string {
  const base = import.meta.env.BASE_URL || '/'
  return base.endsWith('/') ? base : `${base}/`
}

export function toAbsoluteSiteUrl(routePath = '/'): string {
  const origin = normalizeSiteOrigin()
  const base = getBasePath()
  const cleanRoute = routePath.replace(/^\/+/, '')
  return `${origin}${base}${cleanRoute}`
}

export function toAbsoluteAssetUrl(relativeAssetPath: string): string {
  const cleanAsset = relativeAssetPath.replace(/^\/+/, '')
  return `${normalizeSiteOrigin()}${getBasePath()}${cleanAsset}`
}

export function getEnquiryConfig() {
  return {
    whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER?.trim() || '917867813000',
    enquiryEmail: import.meta.env.VITE_ENQUIRY_EMAIL?.trim() || 'mskshahulbhaibiriyani@gmail.com',
    enquiryApiUrl: import.meta.env.VITE_ENQUIRY_API_URL?.trim() || '/api/enquiry/',
    formSubmitEmail: import.meta.env.VITE_FORMSUBMIT_EMAIL?.trim() || '',
  }
}

export function getAnalyticsConfig() {
  return {
    gscVerification: import.meta.env.VITE_GSC_VERIFICATION?.trim() || '',
    ga4MeasurementId: import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim() || '',
  }
}

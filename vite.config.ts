import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function getEnv(): Record<string, string | undefined> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
  return proc?.env ?? {}
}

function resolveDeployTarget() {
  const env = getEnv()
  const deployTarget = env.DEPLOY_TARGET?.trim()
  const explicitBase = env.VITE_BASE_PATH?.trim()
  const explicitOrigin = env.VITE_SITE_URL?.trim()

  if (deployTarget === 'gh-pages' || explicitBase === '/msk-shahul-bhai/') {
    return {
      base: '/msk-shahul-bhai/',
      siteOrigin: explicitOrigin || 'https://risa113.github.io',
    }
  }

  const vercelHost =
    env.VERCEL_PROJECT_PRODUCTION_URL?.trim() ||
    env.VERCEL_URL?.trim()
  const defaultOrigin = vercelHost
    ? `https://${vercelHost.replace(/^https?:\/\//, '')}`
    : 'https://msk-shahul-bhai.vercel.app'

  const normalizedBase = explicitBase
    ? explicitBase.endsWith('/')
      ? explicitBase
      : `${explicitBase}/`
    : '/'

  return {
    base: normalizedBase,
    siteOrigin: explicitOrigin || defaultOrigin,
  }
}

const deployTarget = resolveDeployTarget()

export default defineConfig({
  base: deployTarget.base,
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_SITE_URL': JSON.stringify(deployTarget.siteOrigin),
  },
})

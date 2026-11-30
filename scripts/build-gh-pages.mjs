import { execSync } from 'node:child_process'

execSync('npm run build', {
  stdio: 'inherit',
  env: {
    ...process.env,
    DEPLOY_TARGET: 'gh-pages',
    VITE_BASE_PATH: '/msk-shahul-bhai/',
    VITE_SITE_URL: 'https://risa113.github.io',
  },
})


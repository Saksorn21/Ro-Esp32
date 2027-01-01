import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.RO_DEVICE_URL || 'http://127.0.0.1:8787'
  const proxy = {'/api/v2': {target, changeOrigin: true}}
  return {devtools:{apply:'serve'},plugins:[react()],server:{proxy},preview:{proxy}}
})

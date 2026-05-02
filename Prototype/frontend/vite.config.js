import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '^/(sentiment-summary|sentiment-trend|top-positive|top-negative|top-engaged|word-frequency|hashtags|engagement|score-histogram|dataset-meta|tweets|health|dataset)':
        {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      '/download.csv': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})

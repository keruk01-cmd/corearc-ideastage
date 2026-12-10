import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ base:process.env.IDEASTAGE_HOSTED==='1'?'/ideastage/':'/', plugins: [react()], build: { outDir: process.env.IDEASTAGE_HOSTED==='1'?'dist/hosted':'dist/client', rollupOptions: { output: { manualChunks: { three: ['three', 'three/addons/controls/OrbitControls.js', 'three/addons/loaders/GLTFLoader.js'] } } } }, server: { strictPort: true, proxy: { '/api': 'http://127.0.0.1:8788' } }, preview: { proxy: { '/api': 'http://127.0.0.1:8788' } } });

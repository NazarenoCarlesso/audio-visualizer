import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';

export default defineConfig({
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [glsl()]
});
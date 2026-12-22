/** @type {import('next').NextConfig} */
export default {
  output: 'export',
  // Forge serves the app from an unknown folder, so every asset path must be relative.
  assetPrefix: './',
};

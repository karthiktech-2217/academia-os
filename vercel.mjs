export const config = {
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: 'https://academia-os.onrender.com/api/:path*' },
    { source: '/(.*)', destination: '/index.html' },
  ],
};

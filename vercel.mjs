const backend = process.env.ACADEMIA_BACKEND_URL;
if (!backend) {
  throw new Error('Set ACADEMIA_BACKEND_URL to the public URL of the hosted Academia OS backend.');
}
const origin = new URL(backend);
if (origin.protocol !== 'https:' || origin.pathname !== '/' || origin.search || origin.hash) {
  throw new Error('ACADEMIA_BACKEND_URL must be an HTTPS origin without a path or query.');
}

export const config = {
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  rewrites: [
    { source: '/api/:path*', destination: origin.origin + '/api/:path*' },
    { source: '/(.*)', destination: '/index.html' },
  ],
};

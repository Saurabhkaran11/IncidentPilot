/// <reference types="node" />
import type { NextConfig } from 'next';

// The API binds 127.0.0.1 only and refuses non-loopback callers, so the Next
// server proxies to it rather than the browser calling it cross-origin. That
// also keeps the operator bearer token out of any CORS preflight path.
const API = 'http://127.0.0.1:8080';

const nextConfig: NextConfig = {
  // This app has its own package-lock.json; don't let Turbopack pick a parent folder as the root.
  turbopack: { root: process.cwd() },
  // The dev-mode badge floats over the bottom-left of the sidebar; the build has none.
  devIndicators: false,
  async redirects() {
    return [
      // The workbench used to live at /incidents/<id>, before it moved under /app.
      { source: '/incidents/:id', destination: '/app/incidents/:id', permanent: false },
      { source: '/field-notes', destination: '/notes', permanent: false },
      { source: '/field-notes/:slug', destination: '/notes/:slug', permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: '/v1/:path*', destination: `${API}/v1/:path*` },
      { source: '/healthz', destination: `${API}/healthz` },
    ];
  },
};

export default nextConfig;

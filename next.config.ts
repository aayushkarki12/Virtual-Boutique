import type { NextConfig } from 'next'

const config: NextConfig = {
  // Product images uploaded in the admin are served by /api/images/[id].
  images: { localPatterns: [{ pathname: '/products/**' }, { pathname: '/api/images/**' }], formats: ['image/webp'] },
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
        ]
      }
    ]
  }
}

export default config

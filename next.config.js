/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  // Only student admins can sign in for now. The employee/student sign-in page is kept in
  // app/login/page.tsx: delete this redirect (and link to /login again) to bring it back.
  async redirects() {
    return [{ source: '/login', destination: '/studentadmin/login', permanent: false }];
  },
  async rewrites() {
    const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://127.0.0.1:8000/api/student')
      .replace(/\/api\/student\/?$/, '');
    return [
      {
        source: '/storage/:path*',
        destination: `${backendUrl}/storage/student/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;

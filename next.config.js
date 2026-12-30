const fs = require("fs")
const path = require("path")
const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

/**
 * More hosts next/image may load photos from, for a new file address (an R2
 * custom domain, say) without a code change: IMAGE_HOSTS="files.example.com,
 * *.example.org". https only; read at BUILD time.
 */
const EXTRA_IMAGE_HOSTS = (process.env.IMAGE_HOSTS || "")
  .split(",")
  .map((h) => h.trim().toLowerCase())
  // No wildcards: on a shared CDN domain, anyone's images would run through
  // our optimizer.
  .filter((h) => /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(h))

/**
 * The build root: this app, unless `next` itself is installed above it.
 *
 * Standalone (Vercel, the storefront repo's own CI) `next` lives in this
 * app's node_modules, so the root is this app. Inside the jyt monorepo pnpm
 * puts `next` in the workspace root's node_modules, and Turbopack (Next 16's
 * default builder) refuses to compile files outside its root, so the root
 * becomes the nearest folder holding both (#2636).
 */
function buildRoot() {
  const nextPkg = fs.realpathSync(require.resolve("next/package.json"))
  let dir = __dirname
  while (!nextPkg.startsWith(dir + path.sep)) {
    const parent = path.dirname(dir)
    if (parent === dir) return __dirname
    dir = parent
  }
  return dir
}
const BUILD_ROOT = buildRoot()

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  // Self-hosted origin (#2636): the Docker build sets NEXT_OUTPUT=standalone
  // to get a minimal server bundle. Vercel builds leave it unset.
  ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" } : {}),
  // Origin build only: pages it renders are served on the partner's domain
  // (through Vercel), but their JS/CSS must come from THIS build, not
  // Vercel's, or every chunk 404s on a build-id mismatch.
  ...(process.env.ORIGIN_ASSET_PREFIX
    ? {
        assetPrefix: process.env.ORIGIN_ASSET_PREFIX,
        // Fonts load cross-origin from the asset prefix, and browsers refuse
        // a cross-origin font without CORS.
        async headers() {
          return [
            {
              source: "/_next/static/:path*",
              headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
            },
          ]
        },
      }
    : {}),
  // Pinned explicitly (see buildRoot): the storefront is a submodule with its
  // own lockfile inside the monorepo, so Next would otherwise guess between
  // the two. Tracing and Turbopack must share one root.
  outputFileTracingRoot: BUILD_ROOT,
  turbopack: { root: BUILD_ROOT },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    // Origin build only: photos are resized by THIS server, not Vercel's
    // optimizer (the Hobby plan includes 5K transformations a month). The
    // proxy matcher skips _next/image, so the origin lock does not apply.
    ...(process.env.ORIGIN_ASSET_PREFIX
      ? { path: `${process.env.ORIGIN_ASSET_PREFIX.replace(/\/+$/, "")}/_next/image` }
      : {}),
    minimumCacheTTL: 2592000, // 30 days — reduces Vercel image optimization cache writes
    formats: ["image/avif", "image/webp"],
    // Next 16 allows only quality 75 by default and coerces anything else to
    // it. These are the values our <Image quality={…}> props use (thumbnails
    // 50, quote images 40/60/90), kept so images look and weigh as before.
    qualities: [40, 50, 60, 75, 90],
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "medusa-server-testing.s3.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "medusa-server-testing.s3.us-east-1.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "automatic.jaalyantra.com",
      },
      {
        protocol: "https",
        hostname: "medusa-server-jyt.s3.us-east-1.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
      ...EXTRA_IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname })),
    ],
  },
  serverExternalPackages: [],
}

module.exports = nextConfig

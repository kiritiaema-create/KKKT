import { Html, Head, Main, NextScript } from "next/document";

export default function Document() {
  return (
    <Html lang="en" className="scroll-smooth">
      <Head>
        {/* Primary Meta Tags */}
        <meta charSet="utf-8" />
        <title>MetaWave Gospel — Reviewed Gospel Music Catalog</title>
        <meta
          name="description"
          content="Browse reviewed gospel music in the MetaWave Gospel catalog."
        />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="theme-color" content="#236b4a" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="default"
        />
        <meta name="apple-mobile-web-app-title" content="MetaWave" />

        {/* PWA Manifest & Theme */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="msapplication-TileColor" content="#236b4a" />

        {/* Favicons */}
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon-32x32.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon-16x16.png"
        />

        {/* Open Graph / Facebook */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://metawave.app" />
        <meta
          property="og:title"
          content="MetaWave Gospel — Reviewed Gospel Music Catalog"
        />
        <meta
          property="og:description"
          content="Browse gospel music reviewed for the MetaWave Gospel catalog."
        />
        <meta
          property="og:image"
          content="https://metawave.app/android-chrome-512x512.png"
        />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@sonnguyenhoang" />
        <meta
          name="twitter:title"
          content="MetaWave Gospel — Reviewed Gospel Music Catalog"
        />
        <meta
          name="twitter:description"
          content="Browse gospel music reviewed for the MetaWave Gospel catalog."
        />
        <meta
          name="twitter:image"
          content="https://metawave.app/android-chrome-512x512.png"
        />

        {/* Sitemap */}
        <link rel="sitemap" type="application/xml" href="/sitemap.xml" />
      </Head>
      <body className="antialiased">
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}

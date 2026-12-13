import type { Metadata, Viewport } from 'next'
import './globals.css'
export const metadata: Metadata = {
  title: 'Summit • Habits & Goals',
  description: 'Your 75 Hard challenge, habit log and personal goals.',
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Summit', statusBarStyle: 'black-translucent' },
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b0c0e',
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}

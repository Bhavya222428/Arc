import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Arc â€” Your Life, Archived',
  description: 'A private archive of your life. Memories, letters to your future self, and the story of who you are becoming.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}


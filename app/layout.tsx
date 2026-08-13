import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'At 7 | Seven moments, shared together',
  description: 'Keep seven moments from each month and reveal them with your close circles on the 7th at 7.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}


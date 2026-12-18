import './globals.css'
import { FluidHead } from '../src/styles/fluid/FluidHead'

export const metadata = { title: 'fluid-design · Next' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <FluidHead />
      </head>
      <body>{children}</body>
    </html>
  )
}

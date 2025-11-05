import type React from "react"
import type { Metadata } from "next"
import "@salt-ds/theme/salt-theme.css"
import "./globals.css"
import { Analytics } from "@vercel/analytics/next"
import { SaltProvider } from "@salt-ds/core"

export const metadata: Metadata = {
  title: "FIXatdl Editor",
  description: "FIX Algorithmic Trading Definition Language Editor",
  generator: "v0.app",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,300;1,400;1,500;1,600;1,700;1,800&family=PT+Mono&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <SaltProvider>{children}</SaltProvider>
        <Analytics />
      </body>
    </html>
  )
}

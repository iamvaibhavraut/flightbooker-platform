import './globals.css'

export const metadata = {
  title: 'FlightBooker - Find Your Perfect Flight',
  description: 'Search and book flights to destinations worldwide with the best prices',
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
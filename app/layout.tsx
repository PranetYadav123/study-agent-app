import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Study Agent',
  description: 'A study agent chat interface',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

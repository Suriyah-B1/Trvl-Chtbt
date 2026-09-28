import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Wayfarer | Personal Travel Studio',
  description: 'Build a thoughtful trip around the places and experiences you love.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

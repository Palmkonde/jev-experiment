import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Nav } from '../components/nav.tsx';
import './globals.css';

export const metadata: Metadata = { title: 'Intent search' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th">
      <body>
        <Nav />
        {children}
      </body>
    </html>
  );
}

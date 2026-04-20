import type { Metadata } from 'next';
import { Space_Grotesk, Source_Sans_3 } from 'next/font/google';

import './globals.css';

import { AppShell } from '@/components/layout/app-shell';
import { env } from '@/lib/env';

const displayFont = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
});

const bodyFont = Source_Sans_3({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: env.NEXT_PUBLIC_APP_NAME,
  description: 'Production-grade control plane for cloud-managed Bambu printer farms',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<React.JSX.Element> {
  const appShell = await AppShell({ children });

  return (
    <html lang="en">
      <body className={`${displayFont.variable} ${bodyFont.variable}`}>{appShell}</body>
    </html>
  );
}

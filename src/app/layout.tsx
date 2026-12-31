import type { Metadata, Viewport } from 'next';
import { Red_Hat_Mono, Red_Hat_Text } from 'next/font/google';
import { portfolioConfig } from '@/config/portfolio';
import './globals.css';

const redHatText = Red_Hat_Text({
  variable: '--font-red-hat-text',
  subsets: ['latin'],
  display: 'swap',
});

const redHatMono = Red_Hat_Mono({
  variable: '--font-red-hat-mono',
  subsets: ['latin'],
  display: 'swap',
});

const { name, role, headline } = portfolioConfig;

export const metadata: Metadata = {
  title: `${name} | ${role}`,
  description: `${headline} The portfolio of ${name}, laid out as a small desktop you can explore.`,
  authors: [{ name }],
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#2b3033',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-accent="red"
      className={`${redHatText.variable} ${redHatMono.variable} h-full`}
    >
      <body className="h-full w-full overflow-hidden font-sans">{children}</body>
    </html>
  );
}

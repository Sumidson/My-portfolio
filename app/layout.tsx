import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, JetBrains_Mono, Instrument_Serif, Reenie_Beanie } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  display: "swap",
});

const hand = Reenie_Beanie({
  variable: "--font-hand",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sumidson S Henry — Full Stack Developer & Cloud Enthusiast",
  description:
    "Portfolio of Sumidson S Henry — a Full Stack Developer and Cloud & DevOps enthusiast building responsive web applications with React, Next.js, TypeScript and AWS. Explore projects, experience, and get in touch.",
  keywords: ["portfolio", "developer", "full stack", "web development", "AWS", "cloud", "DevOps", "Next.js"],
  authors: [{ name: "Sumidson S Henry" }],
  openGraph: {
    title: "Sumidson S Henry — Full Stack Developer & Cloud Enthusiast",
    description: "Crafting beautiful digital experiences and scalable cloud architecture",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0d14",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-fx="pending"
      suppressHydrationWarning
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrains.variable} ${instrument.variable} ${hand.variable} h-full antialiased`}
    >
      <head>
        {/* lets CSS hide not-yet-animated content only when JS is actually running */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var d=document.documentElement,p=location.pathname;" +
              "d.classList.add('js',p==='/immersive'?'booting':'ready');" +
              "if(p==='/'){try{d.dataset.theme=localStorage.getItem('pf:theme')==='light'?'light':'dark'}catch(e){d.dataset.theme='dark'}}",
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

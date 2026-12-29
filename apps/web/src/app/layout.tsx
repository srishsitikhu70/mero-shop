import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { QueryProvider } from "@/components/QueryProvider";
import { StoreSettingsProvider } from "@/components/StoreSettingsProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { getCachedStoreSettings } from "@/lib/settings.server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCachedStoreSettings();
  return {
    title: settings.storeName,
    description: settings.storeDescription,
    icons: {
      icon: settings.logoUrl || "/logo.svg",
    },
  };
}

const THEME_INIT_SCRIPT = `(function(){try{var isAdmin=location.pathname.indexOf('/admin')===0;var key=isAdmin?'mero_shop_theme_admin':'mero_shop_theme_storefront';var t=localStorage.getItem(key)||'system';var dark=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);document.documentElement.style.colorScheme=dark?'dark':'light';}catch(e){}})();`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const initialSettings = await getCachedStoreSettings();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <QueryProvider>
            <StoreSettingsProvider initialSettings={initialSettings}>
              <AuthProvider>{children}</AuthProvider>
            </StoreSettingsProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

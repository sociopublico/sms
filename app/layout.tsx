import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { DeployRefresh } from "@/components/DeployRefresh";
import { getI18n } from "@/lib/i18n/server";
import { I18nProvider } from "@/lib/i18n/provider";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: "Socio Management System",
    description: t.meta.description,
  };
}

export const viewport: Viewport = {
  themeColor: "#202020",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, t } = await getI18n();
  return (
    <html lang={locale} className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas font-sans text-navy">
        <I18nProvider locale={locale} messages={t}>
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var u=new URL(location.href);if(!u.searchParams.has("_v"))return;u.searchParams.delete("_v");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}catch(e){}})();',
          }}
        />
        <DeployRefresh deploymentId={process.env.VERCEL_DEPLOYMENT_ID ?? ""} />
        {children}
        </I18nProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { DeployRefresh } from "@/components/DeployRefresh";
import "./globals.css";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "Socio Management System",
  description: "Staffing, timelines y carga del equipo",
};

export const viewport: Viewport = {
  themeColor: "#202020",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas font-sans text-navy">
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var u=new URL(location.href);if(!u.searchParams.has("_v"))return;u.searchParams.delete("_v");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}catch(e){}})();',
          }}
        />
        <DeployRefresh deploymentId={process.env.VERCEL_DEPLOYMENT_ID ?? ""} />
        {children}
      </body>
    </html>
  );
}

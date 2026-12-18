import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@sociopublico/ui-interna"],
  turbopack: {
    root: path.join(__dirname),
  },
  async redirects() {
    return [
      { source: "/proyectos/nuevo", destination: "/projects/new", permanent: true },
      { source: "/proyectos/:id", destination: "/projects/:id", permanent: true },
      { source: "/proyectos", destination: "/projects", permanent: true },
      { source: "/personas", destination: "/people", permanent: true },
      { source: "/tareas", destination: "/tasks", permanent: true },
      { source: "/horas/sync", destination: "/hours/sync", permanent: true },
      { source: "/horas", destination: "/hours", permanent: true },
      { source: "/carga", destination: "/workload", permanent: true },
      { source: "/usuarios", destination: "/users", permanent: true },
      { source: "/ayuda/proyecto-nuevo", destination: "/help/new-project", permanent: true },
      { source: "/ayuda/horas-proyecto-nuevo", destination: "/help/new-project-hours", permanent: true },
      { source: "/ayuda/sync-csv", destination: "/help/csv-sync", permanent: true },
      { source: "/ayuda/:path*", destination: "/help/:path*", permanent: true },
      { source: "/ayuda", destination: "/help", permanent: true },
      { source: "/reportar-horas/:path*", destination: "/report-hours/:path*", permanent: true },
      { source: "/reportar-horas", destination: "/report-hours", permanent: true },
      { source: "/integraciones/:path*", destination: "/integrations/:path*", permanent: true },
      { source: "/staff", destination: "/deliverables", permanent: true },
    ];
  },
};

export default nextConfig;

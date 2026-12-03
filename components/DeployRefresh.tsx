"use client";

import { useEffect } from "react";

const PARAM = "_v";
const ONCE_KEY = "sms-deploy-bust";

export function DeployRefresh({ deploymentId }: { deploymentId: string }) {
  useEffect(() => {
    if (!deploymentId) return;

    let cancelled = false;

    async function check() {
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok || cancelled) return;
        const body = (await response.json()) as { id?: string };
        if (!body.id || cancelled) return;
        if (body.id === deploymentId) {
          sessionStorage.removeItem(ONCE_KEY);
          return;
        }
        if (sessionStorage.getItem(ONCE_KEY) === body.id) return;
        sessionStorage.setItem(ONCE_KEY, body.id);
        document.cookie = "__vdpl=; Path=/; Max-Age=0; Secure; SameSite=Lax";
        const next = new URL(window.location.href);
        next.searchParams.set(PARAM, body.id);
        window.location.replace(next.toString());
      } catch {
        // Sin red, queda la página que trajo el F5.
      }
    }

    void check();
    return () => {
      cancelled = true;
    };
  }, [deploymentId]);

  return null;
}

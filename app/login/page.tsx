"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { Button } from "@/components/ui/Button";
import { Notice } from "@sociopublico/ui-interna";
import { useI18n } from "@/lib/i18n/provider";

function readAuthError() {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const error = hash.get("error") ?? query.get("error");
  const errorCode = hash.get("error_code") ?? query.get("error_code");
  const description = hash.get("error_description") ?? query.get("error_description");
  return { error, errorCode, description };
}

function messageForAuthError(
  error: string | null,
  description: string | null,
  copy: { dbError: string; failedGoogle: string },
) {
  const text = `${error ?? ""} ${description ?? ""}`.toLowerCase();
  if (text.includes("saving new user") || text.includes("database error")) return copy.dbError;
  if (error === "auth" || error === "server_error" || error === "access_denied") return copy.failedGoogle;
  return null;
}

export default function LoginPage() {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { error: authError, errorCode, description } = readAuthError();
    if (!authError && !description) return;

    const message = messageForAuthError(authError, description, t.login) ?? t.login.failed;
    queueMicrotask(() => setError(message));

    const supabase = createClient();
    void supabase
      .rpc("log_auth_event", {
        p_action: "auth.login_failed",
        p_error: description ?? authError,
        p_payload: {
          error: authError,
          error_code: errorCode,
          error_description: description,
        },
      })
      .then(({ error: logError }) => {
        if (logError) console.error("log_auth_event failed", logError.message);
      });

    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    window.history.replaceState({}, "", url.pathname);
  }, [t.login]);

  async function signIn() {
    const supabase = createClient();
    const origin = window.location.origin;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback`,
        queryParams: { hd: "sociopublico.com", prompt: "select_account" },
      },
    });
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-[var(--fondo)] px-6">
      <div className="sms-card w-full max-w-md">
        <BrandMark className="h-10 w-10" />
        <div className="mt-6 flex items-start justify-between gap-4">
          <h1 className="tipo-titulo text-[var(--texto)]">Socio Management System</h1>
          <LocaleSwitch className="mt-1 shrink-0" />
        </div>
        <p className="mt-2 text-[var(--texto-secundario)]">{t.login.lead}</p>
        {error ? (
          <div className="mt-4">
            <Notice tone="error">{error}</Notice>
          </div>
        ) : null}
        <Button type="button" variant="primary" onClick={signIn} className="mt-8 w-full">
          {t.login.continue}
        </Button>
        <p className="mt-6 text-center text-[var(--texto-secundario)]">
          <a href="/report-hours" className="ui-text-link">
            {t.login.reportLink}
          </a>
        </p>
      </div>
    </div>
  );
}

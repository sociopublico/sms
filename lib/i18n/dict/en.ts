import { auditEn } from "@/lib/i18n/dict/audit-en";
import { errorsEn } from "@/lib/i18n/dict/errors-en";
import { helpEn } from "@/lib/i18n/dict/help-en";
import { reportEn } from "@/lib/i18n/dict/report-en";
import { uiEn } from "@/lib/i18n/dict/ui-en";
import type { Dictionary } from "@/lib/i18n/types";

export const en = {
  ...uiEn,
  errors: errorsEn,
  help: helpEn,
  report: reportEn,
  audit: auditEn,
} satisfies Dictionary;

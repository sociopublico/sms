import { Empty } from "@sociopublico/ui-interna";
import { Button } from "@/components/ui/Button";

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="px-4 py-8">
      <Empty title={title} detail={description} />
      {actionHref && actionLabel ? (
        <Button href={actionHref} variant="ghost" className="mt-4">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

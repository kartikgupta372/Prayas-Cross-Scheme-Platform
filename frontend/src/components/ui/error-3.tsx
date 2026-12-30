import { AlertTriangle, RotateCw } from "lucide-react";
import { motion } from "motion/react";

interface DataErrorProps {
  message: string;
  onRetry?: () => void;
  title?: string;
}

export default function DataError({
  message,
  onRetry,
  title = "Data could not be loaded",
}: DataErrorProps) {
  return (
    <motion.section
      role="alert"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border border-destructive/20 bg-destructive/5 p-4"
    >
      <div className="flex min-w-0 items-start gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground">{title}</h3>
          <p className="mt-1 break-words text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RotateCw className="size-4" aria-hidden="true" />
          Retry
        </button>
      )}
    </motion.section>
  );
}

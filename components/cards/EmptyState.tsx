import React from "react";

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = "No results found",
  description = "Try selecting a different topic or clearing your filters to find connections.",
  icon = "🔍",
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-12 border-3 border-dashed border-zinc-350 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 dark:border-zinc-700 max-w-lg mx-auto gap-4">
      <span className="text-6xl animate-bounce" role="img" aria-hidden="true">
        {icon}
      </span>
      <h3 className="text-3xl font-extrabold text-zinc-950 dark:text-zinc-55">
        {title}
      </h3>
      <p className="text-xl text-zinc-800 dark:text-zinc-300 font-medium leading-relaxed max-w-sm">
        {description}
      </p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
};

export default EmptyState;

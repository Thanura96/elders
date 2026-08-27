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
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center shadow-sm">
      <span className="text-5xl" role="img" aria-hidden="true">
        {icon}
      </span>
      <h3 className="text-2xl font-extrabold text-zinc-900">
        {title}
      </h3>
      <p className="max-w-sm text-base leading-7 text-zinc-600">
        {description}
      </p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
};

export default EmptyState;

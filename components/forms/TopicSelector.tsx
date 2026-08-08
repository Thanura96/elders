"use client";

import React from "react";
import { Check } from "lucide-react";
import { DEFAULT_TOPIC_NAMES } from "@/constants/topics";

interface TopicSelectorProps {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
  topics?: string[];
  label?: string;
}

export const TopicSelector: React.FC<TopicSelectorProps> = ({
  value,
  onChange,
  error,
  topics,
  label = "Choose your interests:",
}) => {
  const options = topics?.length ? topics : [...DEFAULT_TOPIC_NAMES];

  const toggleTopic = (topic: string) => {
    if (value.includes(topic)) {
      onChange(value.filter((t) => t !== topic));
    } else {
      onChange([...value, topic]);
    }
  };

  return (
    <div className="w-full flex flex-col gap-3">
      <span className="text-lg font-bold text-zinc-900 dark:text-zinc-150">{label}</span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {options.map((topic) => {
          const isSelected = value.includes(topic);
          return (
            <button
              key={topic}
              type="button"
              onClick={() => toggleTopic(topic)}
              aria-pressed={isSelected}
              className={`flex items-center justify-between px-5 py-4 rounded-xl border-3 text-left transition-all focus:outline-none focus:ring-4 focus:ring-amber-500/80 cursor-pointer min-h-[64px] ${
                isSelected
                  ? "bg-blue-50 border-blue-800 text-blue-900 font-bold dark:bg-blue-950/20 dark:text-blue-200 dark:border-blue-500"
                  : "bg-white border-zinc-400 text-zinc-900 hover:border-zinc-500 font-semibold dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200"
              }`}
            >
              <span className="text-xl">{topic}</span>
              <div
                className={`w-7 h-7 rounded-md border-2 flex items-center justify-center transition-all ${
                  isSelected
                    ? "bg-blue-800 border-blue-800 text-white dark:bg-blue-500 dark:border-blue-500"
                    : "border-zinc-400 bg-zinc-50 dark:bg-zinc-800 dark:border-zinc-600"
                }`}
                aria-hidden="true"
              >
                {isSelected && <Check className="w-5 h-5 stroke-[3]" />}
              </div>
            </button>
          );
        })}
      </div>
      {error && (
        <span
          className="text-base font-bold text-red-700 dark:text-red-400 flex items-center gap-1.5"
          role="alert"
        >
          {error}
        </span>
      )}
    </div>
  );
};

export default TopicSelector;

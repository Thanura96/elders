"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { X } from "lucide-react";

type ToastType = "success" | "error";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: ToastType = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    // Auto-remove after 6 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        className="fixed bottom-6 right-6 z-50 flex flex-col gap-3 max-w-md w-full px-4 sm:px-0"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center justify-between p-5 rounded-xl border-3 shadow-xl transition-all duration-300 ${
              t.type === "success"
                ? "bg-green-150 border-green-700 text-green-950 bg-green-50"
                : "bg-red-150 border-red-700 text-red-950 bg-red-50"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">
                {t.type === "success" ? "✅" : "⚠️"}
              </span>
              <p className="text-lg font-bold">{t.message}</p>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="p-2 rounded-md hover:bg-black/10 focus:outline-none focus:ring-4 focus:ring-amber-500/80 cursor-pointer ml-3 flex items-center justify-center min-w-[44px] min-h-[44px]"
              aria-label="Close notification"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

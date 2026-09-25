"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";

type ToastType = "success" | "error" | "alert";

type Toast = {
  message: string;
  type: ToastType;
  hide?: boolean;
};

type ToastContextType = {
  toast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toastData, setToastData] = useState<Toast | null>(null);

  const toast = (
    message: string,
    type: ToastType = "success",
    hide: boolean = false,
  ) => {
    setToastData({ message, type, hide });
  };

  useEffect(() => {
    if (!toastData) return;

    const timer = setTimeout(() => {
      setToastData(null);
    }, 3000);

    return () => clearTimeout(timer);
  }, [toastData]);

  const colors: Record<ToastType, string> = {
    success: "bg-green-800",
    error: "bg-red-800",
    alert: "bg-yellow-800",
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}

      {toastData && (
        <div
          className={`fixed text-center top-4 left-1/2 -translate-x-1/2 w-full sm:w-fit
      ${colors[toastData.type]}
      ${toastData.hide ? "hidden sm:block" : "block"}
      text-white px-5 py-3 rounded-lg shadow-lg z-9999`}
        >
          {toastData.message}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }

  return context.toast;
}

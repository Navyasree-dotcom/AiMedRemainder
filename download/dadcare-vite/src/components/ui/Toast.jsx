import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const ToastContext = createContext(null);

let toastId = 0;

function ToastItem({ id, title, description, variant = "default", onRemove }) {
  const [isExiting, setIsExiting] = useState(false);

  const handleRemove = useCallback(() => {
    setIsExiting(true);
    setTimeout(() => onRemove(id), 200);
  }, [id, onRemove]);

  React.useEffect(() => {
    const timer = setTimeout(handleRemove, 4000);
    return () => clearTimeout(timer);
  }, [handleRemove]);

  return (
    <div
      className={cn(
        "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border p-4 shadow-lg transition-all duration-200",
        isExiting
          ? "opacity-0 translate-x-4 scale-95"
          : "opacity-100 translate-x-0 scale-100 animate-[toastIn_300ms_ease-out]",
        variant === "destructive"
          ? "border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50"
          : "border-border bg-background"
      )}
    >
      <div className="flex-1 min-w-0">
        {title && (
          <p className="text-sm font-semibold leading-none">
            {title}
          </p>
        )}
        {description && (
          <p
            className={cn(
              "mt-1 text-sm",
              variant === "destructive"
                ? "text-rose-600 dark:text-rose-400"
                : "text-muted-foreground"
            )}
          >
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={handleRemove}
        className="shrink-0 rounded-md p-1 text-muted-foreground opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
        aria-label="Dismiss"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const containerRef = useRef(null);

  const addToast = useCallback(({ title, description, variant = "default" }) => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { id, title, description, variant }]);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast: addToast }}>
      {children}
      {toasts.length > 0 &&
        createPortal(
          <div
            ref={containerRef}
            className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none"
          >
            {toasts.map((t) => (
              <ToastItem key={t.id} {...t} onRemove={removeToast} />
            ))}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
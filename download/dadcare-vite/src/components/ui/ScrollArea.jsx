import React from "react";
import { cn } from "@/lib/utils";

export default function ScrollArea({ className, children, ...props }) {
  return (
    <div
      className={cn(
        "overflow-y-auto scrollbar-thin scrollbar-thumb-muted-foreground/30 scrollbar-track-transparent",
        "scrollbar",
        className
      )}
      {...props}
    >
      {children}
      <style>{`
        .scrollbar-thin {
          scrollbar-width: thin;
        }
        .scrollbar-thin::-webkit-scrollbar {
          width: 6px;
        }
        .scrollbar-thin::-webkit-scrollbar-track {
          background: transparent;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb {
          background-color: rgba(128, 128, 128, 0.3);
          border-radius: 3px;
        }
        .scrollbar-thin::-webkit-scrollbar-thumb:hover {
          background-color: rgba(128, 128, 128, 0.5);
        }
      `}</style>
    </div>
  );
}
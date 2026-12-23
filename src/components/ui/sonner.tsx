"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ className, ...props }: ToasterProps) => {
  return (
    <Sonner
      theme={(typeof document !== "undefined" && (document.documentElement.dataset.theme as "light" | "dark")) || "system"}
      className={cn("toaster group [font-family:inherit]!", className)}
      toastOptions={{ classNames: { title: "text-base!", description: "text-[0.9375rem]! text-foreground!", actionButton: "h-9! px-3! text-[0.9375rem]! bg-primary! text-primary-foreground!" } }}
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-lg)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }

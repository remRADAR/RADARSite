"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/** Join conditional class names without pulling in a dependency. */
export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ *
 * Shared class tokens
 *
 * The Studio keeps the site's editorial-brutalist palette (black field,
 * white signal) but uses sentence-case labels and generous hit areas so
 * the panel reads clearly for both first-time and older editors.
 * ------------------------------------------------------------------ */

export const inputClass =
  "w-full border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-600 outline-none transition focus:border-white focus:ring-1 focus:ring-white/25 disabled:cursor-not-allowed disabled:opacity-50";

export const labelClass = "block text-[11px] font-semibold uppercase tracking-[.14em] text-neutral-400";
export const hintClass = "mt-1.5 block text-xs leading-relaxed text-neutral-500";
export const eyebrowClass = "font-mono text-[10px] uppercase tracking-[.22em] text-neutral-500";

/* ------------------------------------------------------------------ *
 * Button
 * ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-white text-black hover:bg-neutral-200 border border-white",
  secondary: "border border-neutral-600 bg-neutral-900 text-neutral-100 hover:border-white hover:bg-neutral-800",
  ghost: "border border-transparent text-neutral-300 hover:border-neutral-700 hover:text-white",
  danger: "border border-red-800 bg-red-950/40 text-red-200 hover:border-red-500 hover:text-red-100",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-[11px]",
  md: "px-4 py-2.5 text-xs",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex items-center justify-center gap-2 font-mono font-bold uppercase tracking-widest transition disabled:cursor-not-allowed disabled:opacity-40",
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ *
 * Form fields
 * ------------------------------------------------------------------ */

export function Field({
  label,
  hint,
  htmlFor,
  required,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
        {required ? <span className="ml-1 text-red-400" aria-hidden>*</span> : null}
      </label>
      <div className="mt-2">{children}</div>
      {hint ? <span className={hintClass}>{hint}</span> : null}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(inputClass, "resize-y leading-relaxed", props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(inputClass, "cursor-pointer", props.className)} />;
}

/* ------------------------------------------------------------------ *
 * Surfaces
 * ------------------------------------------------------------------ */

export function Card({
  title,
  description,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cx("border border-neutral-800 bg-neutral-900", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-800 px-4 py-3">
          <div>
            {title ? <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-100">{title}</h2> : null}
            {description ? <p className="mt-1 max-w-prose text-xs leading-relaxed text-neutral-500">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </header>
      )}
      <div className={cx("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const BADGE_TONES: Record<Tone, string> = {
  neutral: "border-neutral-700 bg-neutral-800 text-neutral-300",
  success: "border-emerald-800 bg-emerald-950/50 text-emerald-300",
  warning: "border-amber-800 bg-amber-950/50 text-amber-300",
  danger: "border-red-800 bg-red-950/50 text-red-300",
  info: "border-sky-800 bg-sky-950/50 text-sky-300",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest", BADGE_TONES[tone], className)}>
      {children}
    </span>
  );
}

export function statusTone(status: string): Tone {
  if (status === "published") return "success";
  if (status === "archived") return "neutral";
  if (status === "draft") return "warning";
  return "neutral";
}

const NOTICE_TONES: Record<Tone, string> = {
  neutral: "border-neutral-700 bg-neutral-900 text-neutral-300",
  success: "border-emerald-800 bg-emerald-950/40 text-emerald-200",
  warning: "border-amber-800 bg-amber-950/40 text-amber-200",
  danger: "border-red-800 bg-red-950/40 text-red-200",
  info: "border-sky-800 bg-sky-950/40 text-sky-200",
};

export function Notice({
  tone = "neutral",
  title,
  children,
  className,
  role = "status",
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  className?: string;
  role?: "status" | "alert";
}) {
  return (
    <div role={role} className={cx("border px-3 py-2.5 text-xs leading-relaxed", NOTICE_TONES[tone], className)}>
      {title ? <p className="font-mono text-[10px] font-bold uppercase tracking-widest">{title}</p> : null}
      {children ? <div className={cx(title && "mt-1")}>{children}</div> : null}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 border border-dashed border-neutral-800 px-6 py-14 text-center">
      <p className="text-base font-bold uppercase tracking-wide text-neutral-200">{title}</p>
      {description ? <p className="max-w-md text-sm leading-relaxed text-neutral-500">{description}</p> : null}
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone = "neutral",
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  tone?: Tone;
  onClick?: () => void;
}) {
  const accent: Record<Tone, string> = {
    neutral: "text-neutral-100",
    success: "text-emerald-300",
    warning: "text-amber-300",
    danger: "text-red-300",
    info: "text-sky-300",
  };
  const body = (
    <>
      <p className="font-mono text-[10px] uppercase tracking-[.18em] text-neutral-500">{label}</p>
      <p className={cx("mt-2 text-3xl font-black tabular-nums", accent[tone])}>{value}</p>
      {hint ? <p className="mt-1 text-xs leading-relaxed text-neutral-500">{hint}</p> : null}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="border border-neutral-800 bg-neutral-900 p-4 text-left transition hover:border-neutral-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
        {body}
      </button>
    );
  }
  return <div className="border border-neutral-800 bg-neutral-900 p-4">{body}</div>;
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-neutral-500">
      <span className="h-4 w-4 animate-spin border-2 border-neutral-700 border-t-white" aria-hidden />
      <span className="font-mono text-[10px] uppercase tracking-widest">{label}…</span>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Icons — small inline UI glyphs (not illustrations)
 * ------------------------------------------------------------------ */

export type IconName =
  | "dashboard"
  | "article"
  | "media"
  | "music"
  | "chart"
  | "track"
  | "site"
  | "health"
  | "tools"
  | "external"
  | "plus"
  | "search"
  | "chevron"
  | "check"
  | "close"
  | "menu"
  | "eye"
  | "image"
  | "logout";

const ICON_PATHS: Record<IconName, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="7" height="9" /><rect x="14" y="3" width="7" height="5" /><rect x="14" y="12" width="7" height="9" /><rect x="3" y="16" width="7" height="5" /></>,
  article: <><path d="M5 3h11l3 3v15H5z" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
  media: <><rect x="3" y="4" width="18" height="16" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="M21 16l-5-5-6 6-3-3-4 4" /></>,
  music: <><path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  track: <><path d="M3 12h4l3-7 4 14 3-7h4" /></>,
  site: <><rect x="3" y="4" width="18" height="16" /><path d="M3 9h18M9 9v11" /></>,
  health: <><path d="M3 12h4l2-5 4 10 2-5h6" /></>,
  tools: <><path d="M14 6a4 4 0 105.6 5.6L21 21l-3-3-9.4-9.4A4 4 0 0114 6z" /><path d="M3 3l6 6" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5H5V6h5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>,
  chevron: <><path d="M9 6l6 6-6 6" /></>,
  check: <><path d="M4 12l5 5L20 6" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  image: <><rect x="3" y="4" width="18" height="16" /><path d="M3 16l5-5 4 4 3-3 6 6" /></>,
  logout: <><path d="M15 4h4v16h-4" /><path d="M10 8l-4 4 4 4M6 12h9" /></>,
};

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter" className={className} aria-hidden focusable="false">
      {ICON_PATHS[name]}
    </svg>
  );
}

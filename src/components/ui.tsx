"use client";

import type { ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function timeAgo(iso?: string, now = Date.now()): string {
  if (!iso) return "";
  const diff = now - new Date(iso).getTime();
  const d = Math.floor(diff / 864e5);
  if (diff < 0) {
    const ahead = Math.ceil(-diff / 864e5);
    return ahead <= 1 ? "trong 24h tới" : `còn ${ahead} ngày`;
  }
  if (d === 0) {
    const h = Math.floor(diff / 36e5);
    if (h > 0) return `${h} giờ trước`;
    const m = Math.floor(diff / 6e4);
    return m <= 1 ? "vừa xong" : `${m} phút trước`;
  }
  if (d < 30) return `${d} ngày trước`;
  return `${Math.floor(d / 30)} tháng trước`;
}

export function fmtDate(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtDateTime(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function ScoreBadge({ score, size = "md", muted }: { score: number; size?: "sm" | "md" | "lg"; muted?: boolean }) {
  const tone = muted ? "text-muted" : score >= 70 ? "text-good" : score >= 50 ? "text-mid" : "text-muted";
  const ring = muted ? "#cfc9bb" : score >= 70 ? "var(--good)" : score >= 50 ? "var(--mid)" : "#b9b3a6";
  const dim = size === "lg" ? 64 : size === "sm" ? 34 : 46;
  const stroke = size === "lg" ? 5 : 4;
  const r = (dim - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: dim, height: dim }} title={`Độ phù hợp ${score}/100`}>
      <svg width={dim} height={dim} className="-rotate-90">
        <circle cx={dim / 2} cy={dim / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={r}
          fill="none"
          stroke={ring}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`}
        />
      </svg>
      <span className={cx("absolute inset-0 grid place-items-center font-mono font-semibold", tone, size === "lg" ? "text-lg" : size === "sm" ? "text-[11px]" : "text-sm")}>
        {score}
      </span>
    </div>
  );
}

export function Chip({ children, tone = "plain", title }: { children: ReactNode; tone?: "plain" | "good" | "bad" | "warn" | "info" | "dark"; title?: string }) {
  const tones = {
    plain: "bg-paper text-muted border-line",
    good: "bg-[#e7f4ec] text-good border-[#c6e6d3]",
    bad: "bg-[#fdecea] text-[#b3361b] border-[#f6cfc6]",
    warn: "bg-[#fbf1dc] text-[#8a5d05] border-[#eedcae]",
    info: "bg-[#e9eefb] text-[#2f4fa8] border-[#cfd9f3]",
    dark: "bg-ink text-paper border-ink",
  } as const;
  return (
    <span title={title ?? (typeof children === "string" ? children : undefined)} className={cx("inline-block max-w-full truncate rounded-full border px-2 py-0.5 align-middle text-[11px] font-medium leading-4 whitespace-nowrap", tones[tone])}>
      {children}
    </span>
  );
}

export function Button({
  children,
  onClick,
  variant = "ghost",
  disabled,
  type = "button",
  className,
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost" | "signal" | "outline";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
  title?: string;
}) {
  const v = {
    primary: "bg-ink text-paper hover:bg-[#33302a]",
    signal: "bg-signal text-white hover:brightness-95",
    outline: "border border-line bg-card hover:border-ink",
    ghost: "hover:bg-[#ece8de]",
  }[variant];
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={cx("inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed", v, className)}
    >
      {children}
    </button>
  );
}

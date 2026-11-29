"use client";

import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { ArrowDown, ArrowUp, Minus, type LucideIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useId } from "react";
import Link from "next/link";
import { twMerge } from "tailwind-merge";
import { tv, type VariantProps } from "tailwind-variants";

export const metricCardVariants = tv({
  base: [
    "not-prose w-full rounded-2xl border border-[#EAE8E2]",
    "bg-[#F3F2EE] text-foreground transition-all duration-200 shadow-sm",
  ],
  variants: {
    size: {
      sm: "max-w-[280px]",
      md: "max-w-[340px]",
      lg: "max-w-[400px]",
      auto: "w-full max-w-none",
    },
  },
  defaultVariants: {
    size: "auto",
  },
});

const fadeUp = (delay = 0) =>
  ({
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94] as const,
      delay,
    },
  }) as const;

export type MetricCardProps = Omit<ComponentProps<"div">, "value"> &
  VariantProps<typeof metricCardVariants> & {
    label: ReactNode;
    value: number | string;
    prefix?: string;
    suffix?: string;
    decimals?: number;
    trend?: {
      value: number;
      label?: string;
    };
    sentiment?: "positive" | "negative" | "warning" | "neutral";
    sparkline?: number[];
    footer?: ReactNode;
    icon?: LucideIcon;
    href?: string;
    accent?: boolean;
    isLoading?: boolean;
  };

export function MetricCard({
  className,
  size = "auto",
  label,
  value,
  prefix,
  suffix,
  decimals = 0,
  trend,
  sentiment,
  sparkline,
  footer,
  icon: Icon,
  href,
  accent,
  isLoading,
  ...props
}: MetricCardProps) {
  const numericValue = typeof value === "number" ? value : 0;
  const isStringValue = typeof value === "string";

  // Derive resolved sentiment: explicit prop > trend sign > accent fallback
  const resolvedSentiment: "positive" | "negative" | "warning" | "neutral" =
    sentiment ||
    (trend !== undefined
      ? trend.value > 0
        ? "positive"
        : trend.value < 0
        ? "negative"
        : "neutral"
      : accent
      ? "warning"
      : "neutral");

  const innerCardContent = (
    <div className="mx-1.5 mb-1.5 overflow-hidden rounded-xl bg-white border border-[#EAE8E2]/70 shadow-xs transition-all duration-200 group-hover:border-[#D0CCC2] group-hover:shadow-sm">
      <div className="space-y-2.5 p-4 pb-2.5">
        <div className="flex items-baseline justify-between gap-1.5">
          {isLoading ? (
            <div className="h-8 w-20 animate-pulse rounded bg-[#F3F2EE]" />
          ) : isStringValue ? (
            <motion.span
              {...fadeUp(0.08)}
              className="text-2xl font-bold leading-none tracking-tight text-[#171717]"
            >
              {prefix}{value}{suffix}
            </motion.span>
          ) : (
            <AnimatedNumber
              value={numericValue}
              prefix={prefix}
              suffix={suffix}
              decimals={decimals}
            />
          )}

          {trend && !isLoading && (
            <TrendBadge value={trend.value} label={trend.label} />
          )}
        </div>

        {footer && (
          <div className="pt-2 text-[11.5px] text-[#77736D] border-t border-[#F5F4F0]">
            {footer}
          </div>
        )}
      </div>

      {sparkline && sparkline.length > 1 && !isLoading && (
        <Sparkline
          data={sparkline}
          trend={trend?.value}
          sentiment={resolvedSentiment}
        />
      )}
    </div>
  );

  return (
    <div
      data-slot="metric-card"
      className={twMerge(
        metricCardVariants({ size }),
        "relative group",
        className
      )}
      style={{ overflow: "visible" }}
      {...props}
    >
      <div className="flex items-center justify-between px-4 py-2 relative z-30">
        <div className="flex items-center min-w-0">
          {typeof label === "string" ? (
            <motion.span
              {...fadeUp(0)}
              className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#77736D]"
            >
              {label}
            </motion.span>
          ) : (
            label
          )}
        </div>
        {Icon && (
          <div
            className={twMerge(
              "flex h-6 w-6 items-center justify-center rounded-lg bg-white/70 text-[#77736D] shadow-xs transition-colors shrink-0",
              resolvedSentiment === "positive" && "bg-[#EAF6F0] text-[#1E7E55]",
              resolvedSentiment === "warning" && "bg-[#FFF0E8] text-[#E85A24]",
              resolvedSentiment === "negative" && "bg-[#FDF2F1] text-[#DC2626]",
              resolvedSentiment === "neutral" && accent && "bg-[#FFF0E8] text-[#E85A24]",
              href && "group-hover:text-[#171717]"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </div>
        )}
      </div>

      {href ? (
        <Link href={href} className="block text-inherit no-underline">
          {innerCardContent}
        </Link>
      ) : (
        innerCardContent
      )}
    </div>
  );
}

type AnimatedNumberProps = {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
};

function AnimatedNumber({
  value,
  prefix,
  suffix,
  decimals = 0,
}: AnimatedNumberProps) {
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, {
    stiffness: 80,
    damping: 20,
    mass: 1,
  });
  const display = useTransform(spring, (v) => {
    const formatted = v.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return `${prefix ?? ""}${formatted}${suffix ?? ""}`;
  });

  useEffect(() => {
    motionValue.set(value);
  }, [value, motionValue]);

  return (
    <motion.span
      {...fadeUp(0.08)}
      className="text-2xl font-bold leading-none tracking-tight text-[#171717]"
    >
      <motion.span>{display}</motion.span>
    </motion.span>
  );
}

type TrendBadgeProps = {
  value: number;
  label?: string;
};

function TrendBadge({ value, label }: TrendBadgeProps) {
  const isPositive = value > 0;
  const isNeutral = value === 0;

  const Icon = isNeutral ? Minus : isPositive ? ArrowUp : ArrowDown;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, x: -4 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      transition={{
        type: "spring",
        stiffness: 400,
        damping: 22,
        delay: 0.5,
      }}
      className={twMerge(
        "ml-1 flex items-center gap-0.5 rounded-full px-2 py-0.5",
        "text-[11px] font-medium tabular-nums",
        isPositive && "bg-[#EAF6F0] text-[#1E7E55]",
        !isPositive && !isNeutral && "bg-[#FDF2F1] text-[#DC2626]",
        isNeutral && "bg-[#FFF0E8] text-[#E85A24]"
      )}
    >
      <Icon className="size-3" strokeWidth={2.5} />
      <span>
        {isPositive ? "+" : ""}
        {value}%
      </span>
      {label && (
        <span className="ml-0.5 text-[10px] text-[#77736D]/80">
          {label}
        </span>
      )}
    </motion.div>
  );
}

type SparklineProps = {
  data: number[];
  trend?: number;
  sentiment?: "positive" | "negative" | "warning" | "neutral";
};

function Sparkline({ data, trend = 0, sentiment = "neutral" }: SparklineProps) {
  const width = 320;
  const height = 48;
  const padding = 0;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data.map((v, i) => {
    const x = padding + (i / (data.length - 1)) * (width - padding * 2);
    const y = height - padding - ((v - min) / range) * (height - padding * 2);
    return { x, y };
  });

  const pathD = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cpx1 = prev.x + (p.x - prev.x) * 0.4;
      const cpx2 = prev.x + (p.x - prev.x) * 0.6;
      return `C ${cpx1} ${prev.y} ${cpx2} ${p.y} ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

  // Palette: Green (#1E7E55 / #238A62) for Positive, Red (#DC2626 / #C84B42) for Negative, Orange (#E85A24) for Warning/In-Progress
  const strokeColor =
    sentiment === "positive"
      ? "#1E7E55"
      : sentiment === "negative"
      ? "#DC2626"
      : sentiment === "warning"
      ? "#E85A24"
      : trend > 0
      ? "#1E7E55"
      : trend < 0
      ? "#DC2626"
      : "#E85A24";

  const rawId = useId();
  const gradientId = `sparkline-gradient-${rawId.replace(/:/g, "")}`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.35, duration: 0.5 }}
      className="mt-0.5"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[40px] overflow-visible"
        preserveAspectRatio="none"
      >
        <title>Trend sparkline chart</title>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity={0.16} />
            <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
          </linearGradient>
        </defs>

        <motion.path
          d={areaD}
          fill={`url(#${gradientId})`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6, duration: 0.4 }}
        />

        <motion.path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{
            duration: 1.2,
            ease: [0.16, 1, 0.3, 1],
            delay: 0.3,
          }}
        />

        <motion.circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r={3}
          fill={strokeColor}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1.4, type: "spring", stiffness: 400 }}
        />
      </svg>
    </motion.div>
  );
}

export { AnimatedNumber, TrendBadge, Sparkline };

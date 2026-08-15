import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

function Banner({
  kicker,
  title,
  children,
  href,
  cta,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
  href: string;
  cta: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/20 bg-accent-soft/50 px-4 py-3">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-accent">
          {kicker}
        </p>
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-xs text-slate">{children}</p>
      </div>
      <Link href={href}>
        <Button size="sm" variant="primary">
          {cta}
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </div>
  );
}

export function NextStepBanner({
  step,
  title,
  children,
  href,
  cta,
}: {
  step: number;
  title: string;
  children: React.ReactNode;
  href: string;
  cta: string;
}) {
  return (
    <Banner kicker={`Step ${step} of 6`} title={title} href={href} cta={cta}>
      {children}
    </Banner>
  );
}

/** For reference screens that sit beside the main authoring path */
export function ReferenceGuide({
  title,
  children,
  href,
  cta,
}: {
  title: string;
  children: React.ReactNode;
  href: string;
  cta: string;
}) {
  return (
    <Banner kicker="Reference screen" title={title} href={href} cta={cta}>
      {children}
    </Banner>
  );
}

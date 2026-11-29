import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SectionShell } from "@/components/section-shell";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

const monoBtn = "font-mono text-xs uppercase tracking-[0.14em]";

export default function NotFound() {
  return (
    <main>
      <SectionShell id="not-found" backdrop="glow" tint="primary" containerClassName="max-w-3xl text-center">
        <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-6">
          <p className="font-mono text-sm uppercase tracking-[0.2em] text-primary">Error 404</p>
          <h1 className="text-5xl font-semibold tracking-tight sm:text-7xl">Page not found.</h1>
          <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/" className={cn(buttonVariants({ size: "lg" }), monoBtn)}>
              Back to home
            </Link>
            <Link href="/docs" className={cn(buttonVariants({ variant: "outline", size: "lg" }), monoBtn)}>
              Browse the docs
            </Link>
          </div>
        </div>
      </SectionShell>
    </main>
  );
}

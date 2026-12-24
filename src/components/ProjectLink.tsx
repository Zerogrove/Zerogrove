"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { goHome, goProject } from "@/lib/nav";

export function ProjectLink({
  slug,
  className,
  children,
}: {
  slug: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <a
      href={`/projects/${slug}`}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        goProject(router, slug);
      }}
    >
      {children}
    </a>
  );
}

export function BackLink({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <a
      href="/"
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        goHome(router);
      }}
    >
      {children}
    </a>
  );
}

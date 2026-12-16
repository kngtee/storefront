"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SideNav({ items }: { items: { href: string; label: string; extra?: string }[] }) {
  const path = usePathname();
  const home = items[0]?.href;
  return (
    <nav
      aria-label="Dashboard"
      className="flex flex-col gap-0.5 max-[900px]:flex-row max-[900px]:gap-1 max-[900px]:overflow-x-auto"
    >
      {items.map((i) => {
        const current = i.href === home ? path === home : path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={current ? "page" : undefined}
            className="flex min-h-11 items-center rounded-2 px-3 text-[0.9375rem] no-underline transition-colors duration-150 ease-out-soft hover:bg-bg hover:text-text aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold max-[900px]:flex-none"
          >
            {i.label}
            {i.extra ? (
              <span className="ml-auto text-[0.8125rem] font-normal text-muted">{i.extra}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

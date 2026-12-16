"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavIcon } from "./nav-icons";

export function SideNav({ items }: { items: { href: string; label: string; extra?: string }[] }) {
  const path = usePathname();
  const home = items[0]?.href;
  return (
    <nav
      aria-label="Dashboard"
      className="no-scrollbar flex flex-col gap-0.5 max-[900px]:-mx-1 max-[900px]:flex-row max-[900px]:gap-1 max-[900px]:overflow-x-auto max-[900px]:px-1 max-[900px]:pb-1"
    >
      {items.map((i) => {
        const current = i.href === home ? path === home : path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={current ? "page" : undefined}
            className="flex min-h-10 items-center gap-2.5 rounded-2 px-3 text-[0.875rem] whitespace-nowrap no-underline transition-colors duration-150 ease-out-soft hover:bg-bg hover:text-text aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold max-[900px]:flex-none max-[900px]:border max-[900px]:border-line"
          >
            <NavIcon label={i.label} />
            {i.label}
            {i.extra ? (
              <span className="ml-auto pl-2 text-[0.75rem] font-normal text-muted">{i.extra}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

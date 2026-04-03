"use client";

import Link from "next/link";

export function PageBreadcrumbs({ items }: { items: Array<{ label: string; href: string }> }) {
  if (items.length <= 1) {
    return null;
  }

  return (
    <nav aria-label="Breadcrumb" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={`${item.href}-${index}`} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            {isLast ? <strong>{item.label}</strong> : <Link href={item.href}>{item.label}</Link>}
            {!isLast ? <small style={{ color: "#9ca3af" }}>/</small> : null}
          </span>
        );
      })}
    </nav>
  );
}


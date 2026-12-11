"use client";

import { buttonClass } from "@/components/ui";

export function PrintButton({ label = "Cetak Rapor" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={`${buttonClass} print:hidden`}
    >
      {label}
    </button>
  );
}

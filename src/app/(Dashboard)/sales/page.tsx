"use client";

import { Suspense } from "react";
import SaleListClient from "./_components/SelectListClient";

// Salesmen's own sales list (admins see manual sales under Orders → Manual). The filters live in
// the address, which needs this Suspense boundary.
export default function Page() {
  return (
    <Suspense fallback={<div className="p-4 text-sm text-gray-500">Loading sales…</div>}>
      <SaleListClient />
    </Suspense>
  );
}

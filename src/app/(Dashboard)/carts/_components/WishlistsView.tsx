"use client";

import { useUrlParam } from '@/lib/useUrlParam';
import { useMemo } from "react";
import { format } from "date-fns";
import { ExternalLink, Heart, Loader2, Mail, Phone, Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import Thumb from "@/components/admin/Thumb";
import { formatTaka } from "@/lib/money";
import { useGetAllWishlistsQuery } from "@/redux/store/api/wishlist/wishlistAdminApi";

const SHOP = "https://khushbuwaala.com";

// What signed-in customers saved for later: a gentle reminder or a restock is often all it takes.
// One card per customer, the same on phones and computers.
export default function WishlistsView() {
  const [search, setSearch] = useUrlParam<string>("search", "");
  const term = search.trim();
  const { data, isLoading, isFetching } = useGetAllWishlistsQuery(term ? { searchTerm: term } : undefined);
  const customers = useMemo(() => data?.data?.customers ?? [], [data]);
  const totals = data?.data?.totals;

  // The products saved by the most customers
  const popular = useMemo(() => {
    const counts = new Map<string, { name: string; slug: string; count: number }>();
    for (const c of customers) {
      for (const it of c.items) {
        const cur = counts.get(it.product.id) || { name: it.product.name, slug: it.product.slug, count: 0 };
        cur.count++;
        counts.set(it.product.id, cur);
      }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  }, [customers]);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Customers</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-lg font-bold text-gray-900">
            <Users className="h-4 w-4 text-rose-500" /> {totals?.customers ?? "–"}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-3 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Saved products</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-lg font-bold text-gray-900">
            <Heart className="h-4 w-4 fill-rose-500 text-rose-500" /> {totals?.items ?? "–"}
          </p>
        </div>
        <div className="col-span-2 rounded-lg border border-gray-200 bg-white p-3 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Saved most</p>
          <p className="mt-1 text-xs text-gray-700">
            {popular.length
              ? popular.map((p, i) => (
                  <span key={p.slug}>
                    {i ? " · " : ""}
                    <span className="font-semibold">{p.name}</span> ({p.count})
                  </span>
                ))
              : "Nothing saved yet."}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by customer, phone, email or product"
          className="h-10 bg-white pl-9 text-sm"
        />
        {isFetching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-gray-400" />}
      </div>

      <p className="text-[11px] text-gray-500">
        Only signed-in customers&apos; wishlists are saved on the server. Visitors who are not signed in keep theirs on their own phone.
      </p>

      {isLoading ? (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl border border-gray-200 bg-white" />
          ))}
        </div>
      ) : customers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-12 text-center text-sm text-gray-500">
          {term ? "No wishlist matches this search." : "No customer has saved a product yet."}
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {customers.map((c) => (
            <div key={c.customer.id} className="flex flex-col rounded-xl border border-gray-200 bg-white p-3 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-gray-900">{c.customer.name || "Customer"}</p>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-600">
                    {c.customer.phone ? (
                      <a href={`tel:${c.customer.phone}`} className="inline-flex items-center gap-1 hover:text-emerald-700">
                        <Phone className="h-3 w-3" /> {c.customer.phone}
                      </a>
                    ) : null}
                    <a href={`mailto:${c.customer.email}`} className="inline-flex min-w-0 items-center gap-1 truncate hover:text-emerald-700">
                      <Mail className="h-3 w-3 shrink-0" /> <span className="truncate">{c.customer.email}</span>
                    </a>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                  {c.items.length} saved
                </span>
              </div>

              <ul className="mt-2.5 divide-y divide-gray-100 border-t border-gray-100">
                {c.items.map((it) => (
                  <li key={it.id} className="flex items-center gap-2.5 py-2">
                    <Thumb src={it.product.primaryImage} alt={it.product.name} size={40} className="h-10 w-10 shrink-0 rounded-md border border-gray-100 object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-gray-900">{it.product.name}</p>
                      <p className="text-[11px] text-gray-500">
                        {it.product.fromPrice ? `from ${formatTaka(it.product.fromPrice)} · ` : ""}
                        saved {format(new Date(it.addedAt), "d MMM yyyy")}
                        {!it.product.available ? <span className="ml-1 font-semibold text-amber-700">· hidden in shop</span> : null}
                      </p>
                    </div>
                    <a
                      href={`${SHOP}/product/${it.product.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${it.product.name} in the shop`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-gray-500 hover:bg-gray-50 hover:text-emerald-700"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

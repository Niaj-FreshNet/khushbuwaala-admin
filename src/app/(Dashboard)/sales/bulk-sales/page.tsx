import { redirect } from "next/navigation";

// "Bulk Sales" is now the Wholesale tab of Add Sales; old links and bookmarks land there.
export default function BulkSalesRedirect() {
  redirect("/sales/add-sales?tab=wholesale");
}

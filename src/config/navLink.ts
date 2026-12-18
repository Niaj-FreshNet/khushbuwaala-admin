// File: config/navLinks.ts

import {
  LayoutDashboard,
  Package,
  Plus,
  List,
  Tags,
  ShoppingCart,
  Warehouse,
  Newspaper,
  Calculator,
  Wallet,
  BookOpen,
  Boxes,
  CreditCard,
  LucideListOrdered,
  BadgeDollarSign,
  Store,
  Users2,
  UserCog,
  Settings,
  Truck,
  Sparkles,
  MessageSquareText,
  FileSpreadsheet,
  FlaskConical,
  ShieldCheck,
  Receipt,
  Home,
  FileText,
  CalendarCheck,
} from "lucide-react";

import { MdReviews } from "react-icons/md";
import { GiPerfumeBottle } from "react-icons/gi";
import { GoReport } from "react-icons/go";

/** lucide-react and react-icons components (both take className) */
type NavIcon = React.ComponentType<{ className?: string }>;

interface NavLink {
  name: string;
  href: string;
  icon: NavIcon;
  roles: string[];
  subItems?: {
    name: string;
    href: string;
    icon: NavIcon;
    roles: string[];
  }[];
}

export const navLinks: NavLink[] = [
  // Ordered by how often it is used: daily work first (orders, sales, the AI briefing), then
  // products and stock, customers, money, the website, and settings last. Names stay short so
  // they fit a phone. Inbox, Ask the AI, Weekly and Radar open from the AI Briefing page.

  // ================= DAILY =================
  // Order chosen by the owner (2026-12-05): Dashboard, AI Briefing, New Sale, Orders, Add Expense
  { name: "Dashboard", href: "/", icon: LayoutDashboard, roles: ["ADMIN", "SUPER_ADMIN"]},
  // The AI worker's morning briefing, its tasks and the Page post waiting for approval
  { name: "AI Briefing", href: "/ai-briefing", icon: Sparkles, roles: ["ADMIN", "SUPER_ADMIN"]},
  // One page with Retail and Wholesale tabs
  { name: "New Sale", href: "/sales/add-sales", icon: Plus, roles: ["SALESMAN", "ADMIN", "SUPER_ADMIN"] },
  // Salesmen cannot open Orders, so they have their own list
  { name: "My Sales", href: "/sales", icon: List, roles: ["SALESMAN"] },
  // website orders and manual sales together (tabs: All, Website, Manual)
  { name: "Orders", href: "/orders", icon: LucideListOrdered, roles: ["ADMIN", "SUPER_ADMIN"]},
  // Spending is entered every day (tea, rickshaw, courier boxes, ads), so it sits with the daily work
  { name: "Add Expense", href: "/expense/add", icon: Receipt, roles: ["SALESMAN", "ADMIN", "SUPER_ADMIN"] },

  // ================= PRODUCTS & STOCK =================
  {
    name: "Products",
    href: "/products",
    icon: Package,
    roles: ["ADMIN", "SUPER_ADMIN"],
    subItems: [
      { name: "All Products", href: "/products", icon: Package, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "AI Studio", href: "/products/studio", icon: Sparkles, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Price List", href: "/price-list", icon: FileSpreadsheet, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Categories", href: "/categories", icon: Tags, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Scent Families", href: "/fragrance-families", icon: GiPerfumeBottle, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Materials", href: "/materials", icon: Boxes, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Scent Review", href: "/scent-review", icon: ShieldCheck, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Scent Data Check", href: "/fragrance-data", icon: FlaskConical, roles: ["ADMIN", "SUPER_ADMIN"]},
    ],
  },
  {
    name: "Stock",
    href: "/stock",
    icon: Warehouse,
    roles: ["ADMIN", "SUPER_ADMIN"],
    subItems: [
      { name: "Stock", href: "/stock", icon: Boxes, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Low Stock", href: "/stock/low-stock-alertz", icon: GoReport, roles: ["ADMIN", "SUPER_ADMIN"]},
    ],
  },

  // ================= CUSTOMERS =================
  {
    name: "Customers",
    href: "/customer-list",
    icon: Users2,
    roles: ["ADMIN", "SUPER_ADMIN"],
    subItems: [
      { name: "All Customers", href: "/customer-list", icon: Users2, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Follow-ups", href: "/customer-list?tab=follow-ups", icon: CalendarCheck, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Messages", href: "/messages", icon: MessageSquareText, roles: ["ADMIN", "SUPER_ADMIN"]},
      // Khushbuwaala at Home: visit requests to call, confirm and assign
      { name: "Home Visits", href: "/scent-guide?tab=visits", icon: Home, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Reviews", href: "/reviews", icon: MdReviews, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Carts", href: "/carts", icon: ShoppingCart, roles: ["ADMIN", "SUPER_ADMIN"]},
    ],
  },

  // ================= MONEY =================
  // Salesmen see Expenses (Add Expense is in the daily part) (the API limits them to their own records);
  // the investor sees Finance.
  {
    name: "Money",
    href: "#",
    icon: Wallet,
    roles: ["SALESMAN", "ADMIN", "SUPER_ADMIN", "INVESTOR"],
    subItems: [
      { name: "Finance", href: "/finance", icon: Calculator, roles: ["SUPER_ADMIN", "INVESTOR"] },
      { name: "Payments", href: "/payments", icon: CreditCard, roles: ["ADMIN", "SUPER_ADMIN"]},
      // Money Steadfast has paid us; cleared parcels become Completed + Paid (D-026)
      { name: "Courier Payouts", href: "/courier-payouts", icon: Truck, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Expenses", href: "/expense", icon: List, roles: ["SALESMAN", "ADMIN", "SUPER_ADMIN"] },
    ],
  },
  { name: "Investor", href: "/investor", icon: UserCog, roles: ["INVESTOR"] },

  // ================= WEBSITE =================
  {
    name: "Website",
    href: "/storefront",
    icon: Store,
    roles: ["ADMIN", "SUPER_ADMIN"],
    subItems: [
      { name: "Homepage", href: "/storefront", icon: Store, roles: ["ADMIN", "SUPER_ADMIN"]},
      // Khushbuwaala AI on the website (quiz + AI chat): preview link, settings, chats
      { name: "Khushbuwaala AI", href: "/scent-guide", icon: Sparkles, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Discounts", href: "/discounts", icon: BadgeDollarSign, roles: ["ADMIN", "SUPER_ADMIN"]},
      { name: "Blogs", href: "/blogs", icon: BookOpen, roles: ["ADMIN", "SUPER_ADMIN"]},
      // shipping, exchange, refund, privacy and terms pages of the shop (Super Admin edits them)
      { name: "Policy pages", href: "/policy-pages", icon: FileText, roles: ["SUPER_ADMIN"]},
      { name: "New Blog", href: "/blogs/add", icon: Newspaper, roles: ["ADMIN", "SUPER_ADMIN"]},
    ],
  },

  // ================= SETTINGS (Super Admin) =================
  {
    name: "Settings",
    href: "#",
    icon: Settings,
    roles: ["SUPER_ADMIN"],
    subItems: [
      { name: "Investors", href: "/manage-investor", icon: UserCog, roles: ["SUPER_ADMIN"] },
      { name: "Roles", href: "/role-manager", icon: Settings, roles: ["SUPER_ADMIN"] },
    ],
  },
];

# Khushbuwaala Admin (Next.js 16, app router)

Admin dashboard for Khushbuwaala Perfumes (Dhaka). Owner: Niaj (prefers plain language, simple analogies, structured explanations).

## Stack
Next.js 16 (Turbopack), React client components, RTK Query (`baseApi.injectEndpoints`), shadcn/Tailwind, lucide-react, sonner.
API hooks live in `src/redux/store/api/<area>/`. Auth hook: `src/redux/store/hooks/useAuth`.

## Roles
USER, SALESMAN, ADMIN, SUPER_ADMIN, INVESTOR.
- `/price-list`: ADMIN + SUPER_ADMIN can view (gated in `src/proxy.ts` and in the page).
- Cost price / margin / costing: SUPER_ADMIN only (UI hidden for ADMIN; backend enforces).

## Key work done
- `src/app/(Dashboard)/price-list/page.tsx`: Google-Sheets-like Master Price Sheet (resizable/movable/hideable columns, filters, presets, themes, inline edit, bulk edit, product drawer with costing tab). Settings saved in localStorage key `kw_pricesheet_v2`.
- All `tsc --noEmit` errors fixed; `npm run build` passes (Next 16.4.6).
- `middleware.ts` migrated to `proxy.ts`.

## Shared admin building blocks
- `src/components/admin/MobileCards.tsx`: phone card layout. List pages render the desktop table in `hidden md:block` and the same rows as cards (`md:hidden`). Check new pages at 390px: 0px sideways overflow.
- `src/components/admin/ConfirmProvider.tsx`: `useConfirm()` / `usePrompt()` instead of window.confirm/prompt (mounted in DashboardShell).
- `src/components/admin/RestockDialog.tsx`: the one restock form (super admin: purchase with cost + average cost; admin: count only).
- `src/lib/money.ts`: `formatTaka` / `formatNumber`. Always pass a locale when formatting numbers (a phone set to Bangla changes the output otherwise).
- Typed API: every endpoint in `src/redux/store/api/` has request/response types; shared types in `src/types/` (`api.types.ts` envelopes, `order.types.ts` with `orderDisplayLines` / `toEditableLines`, `investor.types.ts`, `expense.types.ts`).
- `src/lib/apiError.ts`: `apiErrorMessage(err, fallback)` for toasts. `src/lib/paymentMethods.ts`: the one payment-method list and labels (handles legacy names). `src/lib/salePlatforms.ts`: sale platforms.
- `src/components/admin/Thumb.tsx`: product images (next/image; unoptimized for other hosts and blob/data URLs).
- `FormWrapper` is generic: `onSubmit(data, form)`, so server field errors can be set on the form.
- Stock is kept per PRODUCT in ml/gm (`Product.stock`); variant `stock` / `lowStockAlert` are not used.

## Housekeeping
- Unused storefront copies were removed 2026-11-22 (import-graph check from every page/layout/route). Before deleting anything else, check it is unreachable the same way.
- `/ledger` redirects to `/finance?tab=ledger`.
- Tracking docs for all three projects: `D:\Projects\khushbuwaala\KHUSHBUWAALA_*.md`.

## Commands
`npm run dev`, `npm run build`, `npx tsc --noEmit`, `npm run lint` (eslint; 0 problems, fails on any warning; `any` and unused code are errors). Backend lives in `D:\Projects\khushbuwaala\khushbuwaala-backend`.

## AI Daily Briefing (2026-12-03)
- `/ai-briefing` (ADMIN + SUPER_ADMIN; gated in `src/proxy.ts`): the AI worker's morning briefing, its tasks (Done / Skip / Undo) and the day's Facebook Page post. Only SUPER_ADMIN can edit the caption, skip it, or press **Approve & Publish** (the backend refuses others too). A changed caption must be saved first; the backend re-checks it (no price, shop links only) before it can be published.
- API: `src/redux/store/api/aiBriefing/aiBriefingApi.ts` (tag `AiBriefing`) → backend `/api/ai/...`. Types: `src/types/aiBriefing.types.ts`. Figures are shown as the worker computed them; the page does no arithmetic.

## AI actions (Phase 3 stage 1, 2026-12-03)
- `/ai-briefing` → `_components/AiActions.tsx`, shown above the day's briefing: "Actions waiting for you" (cards the AI or a daily rule proposed, with the backend's before → after preview and any problems), history with **Undo**, the audit trail, and "Limits and switches" (actions on/off, dry run, ad and discount limits).
- Only SUPER_ADMIN can approve, reject, undo or change limits; ADMIN sees everything read-only. The backend refuses others too and re-checks every limit on each click. A card with problems cannot be approved. While dry run is on the button runs the checks and changes nothing.
- API in `aiBriefingApi.ts` (tag `AiAction`; execute and undo also refresh `Expenses`, `Discount`, `Finance`). Open actions poll every 60 s. Types in `src/types/aiBriefing.types.ts`. Never show cost prices here: the backend only names sizes that would sell below cost.

## AI watchdog (Phase 3 stage 2, 2026-12-03)
- `/ai-briefing` → `_components/AiPulse.tsx`, the "Live watch" box at the top of the page: the latest 2-hourly check (11:00 to 23:00 Dhaka), Haiku's note, open and seen alerts with **Seen it** (ADMIN + SUPER_ADMIN), "Today so far" figures, alerts cleared in the last 24 hours, and a warning when a due check has not arrived.
- API in `aiBriefingApi.ts`: `getAiPulse` (`/ai/pulse`, tag `AiPulse`, polls every 5 minutes) and `ackAiAlert`. The worker decides every alert and figure; the page shows them as given.

## AI briefing page layout (2026-12-03)
- `page.tsx`: five tap-to-jump tiles at the top (Live watch, Actions, Tasks, Page post, Grow sales; section ids `watch`, `actions`, `tasks`, `post`, `growth`; two columns on phones, five from `md`), then one column on phones and tablets with the "now" part first (`AiPulse`, `AiActions`); from `xl` the day's briefing is on the left and live watch + actions form the right-hand rail. The tiles reuse the sections' RTK queries (no extra requests).
- `_components/Briefing.tsx`: day picker, tasks, Page post, decisions, briefing text and figures. `_components/parts.tsx`: shared `Section` (a `@container`, so inner layouts use container variants like `@md:` rather than screen breakpoints), `Card`, `Chip`, `TONE` colours, Dhaka date helpers.
- `AiActions.tsx`: History, Audit and Limits open in a right-hand `Sheet` (full width on phones); only the sheet body scrolls so its close button stays visible. Fresh alerts are sorted urgent → warning → note.

## Grow sales (Phase 3 stage 3, 2026-12-03)
- `_components/Growth.tsx`, under the briefing in the left column: four tabs. **Calls** (unbooked website orders by age, with Call, WhatsApp with the confirmation message, Book courier and Cancel order behind a confirm, and outcome pills), **Refills** (WhatsApp with the refill message, then "Yes, mark sent" in the toast), **Restock** (amounts per product, a copyable list per supplier) and **Bundles** (idea cards: price, saving, margin for Super Admin; Copy / Keep / Dismiss). Settings (Super Admin) open in a Sheet.
- API in `aiBriefingApi.ts`: `getAiGrowth` (tag `AiGrowth`, also refreshed by `Order`), `addGrowthFollowUp`, `saveGrowthSettings`. Nothing on this page sends a message: WhatsApp links only open the chat with the text filled in.

## Ask the AI (Phase 3 stage 4, 2026-12-03)
- `/ai-briefing/chat` (`chat/page.tsx`), Super Admin only (sidebar "Ask the AI", and a button in the AI Daily Briefing header). Chat list on the left from `lg`, in a left Sheet on phones; the open chat is kept in the address (`?c=<id>`). Starter questions in English and Bangla; Enter sends, Shift+Enter is a new line, and Enter never sends while a Bangla keyboard is still composing.
- Answers are shown with a small built-in formatter (bold, "- " and "1. " lists; no HTML). Cards an answer proposed link to `/ai-briefing#actions` with their live status; nothing changes until Approve there. Today's spending shows as "Today $x of $cap".
- API in `aiBriefingApi.ts`: `getAiChats` (list + usage), `getAiChat`, `sendAiChat` (invalidates `AiChat` and `AiAction`).

## Inbox (Phase 3 stage 5, 2026-12-04)
- `/ai-briefing/inbox` (`inbox/page.tsx`), admins and the Super Admin (sidebar "Inbox", and a button in the AI Daily Briefing header). Messenger and Instagram chats from the backend's `/ai/inbox`, waiting first (tabs Waiting / Missed / All; it opens on Missed or All when nobody waits). The list re-reads every 2 minutes; the refresh button asks Meta now (`?fresh=1`). The open chat is in the address (`?c=<id>&p=<platform>`); on phones the list and the chat take turns, from `lg` they sit side by side.
- "Draft with AI" writes a reply into the box (a saved draft fills it once per chat, never over typing); its "Note for you" is never sent. Copy and "Meta inbox" (Business Suite) always work. Send shows only for the Super Admin after they switch sending on in Inbox settings (with a confirm), only inside Meta's 24-hour window, and always asks first with the exact text. Inbox settings also hold the shop facts the AI may use.
- API in `aiBriefingApi.ts`: `getAiInbox`, `getAiInboxThread`, `draftAiInboxReply` (patches the open chat and the usage chip, no refetch), `sendAiInboxReply` and `saveAiInboxSettings` (invalidate `AiInbox`).

## Weekly boardroom (Phase 3 stage 6, 2026-12-04)
- `/ai-briefing/boardroom` (`boardroom/page.tsx`), Super Admin only because it shows cost-based margins (sidebar "Weekly boardroom", and a "Weekly" button in the AI Daily Briefing header; on phones those header buttons wrap under the title). The worker writes one review every Saturday 12:30 for the week Saturday to Friday; the page opens on the latest, with a week picker.
- Shows the figures exactly as the worker formatted them (`figures.tiles`, product and district lists, each ad's FRESH/WATCH/TIRED/NEW verdict with its weeks, what was measured for the week's actions, the shop's work counts), the AI's headline, summary and section texts, the scorecard (last week's actions and moves judged) and the moves for this week. Moves can be marked Done, Skipped or reopened; a move with an action card shows the card's live status and links to `/ai-briefing#actions`, where it is approved like any other card. Phone: one column, moves right after the headline; from `xl` the moves and scorecard sit in a right rail.
- API in `aiBriefingApi.ts`: `getAiWeeklyList`, `getAiWeekly` (`weekEnd` or `latest`; provides `AiWeekly` and `AiAction`), `updateAiWeeklyMove` (invalidates `AiWeekly`; a 409 means the review was re-run meanwhile).

## Competitor radar (Phase 3 stage 7, 2026-12-04)
- `/ai-briefing/radar` (`radar/page.tsx`), for admins and the Super Admin (sidebar "Competitor radar", and a "Radar" button in the AI Daily Briefing header). Only the Super Admin adds, edits, pauses or removes shops (at most 15, in a right-hand sheet opened by "Shops (n)") and ticks moves off; admins read.
- The worker looks at the active shops every night at 03:30: public websites read politely (robots.txt, few pages, no logins) and public Instagram business profiles through Meta's Business Discovery. Meta does not let our app read other shops' ads, so each shop has an Ad Library link (`adLibraryUrl`, opened by a person) and a notes field the AI reads every night.
- The page shows one night at a time (day picker): count tiles, the AI's headline and summary (with any problems and any numbers the AI wrote that are not in the figures), up to three counter-moves (ideas only: Done/Skip/Reopen changes nothing in the shop), what changed since the night before, price checks (ours per ml against theirs; cards on phones, a table from `md`), each shop's source statuses, site and Instagram figures, and what the radar cannot see. Links into other sites go through `safeUrl` (http/https only) with `rel="noopener noreferrer nofollow"`.
- API in `aiBriefingApi.ts`: `getAiCompetitors`, `addAiCompetitor`, `updateAiCompetitor`, `removeAiCompetitor`, `getAiRadarList`, `getAiRadar` (`day` or `latest`; 404 until the first night), `updateAiRadarMove` (a 409 means the night was re-run meanwhile); all use the `AiRadar` tag.

## Storefront content (2026-11-23)
- `/storefront` ("Home page content", ADMIN + SUPER_ADMIN): announcement bar, hero banners and home page product rows. API: `src/redux/store/api/storefront/storefrontApi.ts` → backend `/api/storefront/settings`. The backend checks every save and names what is wrong; show its message.
- Banners (2026-11-24): each picture is previewed in the shop's real banner box. `src/lib/heroShape.ts` is a copy of the storefront rule (`khushbuwaala-frontend/src/lib/storefrontSettings.ts` → `heroBoxShape`): change both together. Advised sizes 1920 × 680 (computers; the box is kept between 2.8:1 and 3.4:1 so the first product row stays on the first screen), 1080 × 1080 (phones).

## Customer messages (2026-12-04)
- `/messages` (ADMIN + SUPER_ADMIN; gated in `src/proxy.ts`), tabs in the address (`?tab=`): Outbox (one-click WhatsApp/SMS marks the row sent; `?campaign=` filters one promotion), Templates (`?template=<key>` opens the editor: variables, live preview, test send, back to default), Automations, Promotions (starting one is SUPER_ADMIN only), Settings (shop details, review links, channel status, no-offers list). Files in `src/app/(Dashboard)/messages/_components/`.
- API `src/redux/store/api/messages/messagesApi.ts` (tag `Messages`), types `src/types/messages.types.ts`.
- `components/admin/OrderMessage.tsx` takes its texts from the saved templates (falls back to the two built-in ones) and records each send in the order's history.
- Records show their short number as `#100234` (`ref`); search accepts it with or without `#`.

## Light / Dark look (2026-12-04)
- Sun/moon button on the top bar (`components/admin/ThemeToggle.tsx`, next to the account menu): Light, Dark or "Same as device". Kept per browser in localStorage `kw-theme` (default: same as device; nothing saved = follow the device). `src/lib/theme.ts` holds the helpers (`useResolvedTheme`, `useThemeChoice`, `setChoice`) and `THEME_SCRIPT`, which the root layout runs in `<head>` so a dark page never flashes white.
- Dark mode does NOT use `dark:` classes page by page. `src/app/dark-theme.css` (generated by `node scripts/gen-dark-theme.mjs`; never edit it by hand) re-maps Tailwind's fixed colours when `<html>` has `dark`: grey scales (gray/slate/stone/zinc/neutral) flip, `white` becomes the card colour, 50 to 300 tints of every colour become dark tints, coloured text 600+ gets lighter, `text-white` stays white, and elements whose own background is gray-800/900/950 or black keep their original greys. So new pages written with the usual `bg-white` / `text-gray-900` / `bg-emerald-50` classes get dark mode for free. Write `dark:` variants only for arbitrary colours (`bg-[#...]`), and give them arbitrary values too (`dark:text-[#8fd3ae]`): a palette class inside `dark:` is re-mapped as well (`dark:bg-gray-800` is a LIGHT grey, `dark:text-emerald-300` a dark tint).
- `kw-light` keeps an area exactly as in the light look: the printable invoice paper (`InvoiceSheet`, `SaleInvoiceDialog`) and the side menu (already dark by design). Printing always uses the light colours.
- Charts draw with fixed colours: use `useChartColors()` (`src/lib/chartColors.ts`). The price list shows its Midnight sheet theme while the dark look is on (the saved sheet theme returns with the light look); the blog editor (Jodit) switches to its dark theme.

## Policy pages (2026-12-05)
- `/policy-pages` (SUPER_ADMIN only: `src/proxy.ts` in three places, nav item under Website): edit the shop's shipping, exchange, refund, privacy and terms pages in English and Bangla, live preview (`PolicyPreview.tsx`, kept light), Save with confirm, earlier versions with Restore, "Remove Bangla", and the list of other places that state the same facts.
- `src/lib/policyText.ts` is a copy of the backend's page-text format; change backend, storefront and admin together. API `src/redux/store/api/policyPages/policyPagesApi.ts` (tag `PolicyPage`), types `src/types/policyPages.types.ts`.

## Exchange (2026-12-05)
- New sale form: "Exchange an earlier item" (`sales/_components/ExchangePicker.tsx`) lists the customer's earlier delivered items by the typed phone (`useLazyGetExchangeableQuery`). Ticked items come off the total as credit; outside the 7-day policy or bought at a discount shows an amber note and can still go ahead (owner's rule: flexible). A total below zero reads "Give back". The backend works out the real credit and amount.
- `src/lib/exchange.ts` (types and helpers). Invoices (`SaleInvoiceDialog`, `InvoiceSheet` via `OrderInvoice`/`SalesInvoice`) show "Exchange: item ... −৳x"; details modals use `components/admin/ExchangeSummary.tsx`; lists use `components/admin/ExchangeBadge.tsx` (own "Exchange" line on phone cards). Edit totals subtract `exchangeCredit`.

## Show stock to customers, and pre-order (2026-12-13)
- `Product.showStockPublicly` (off = customers always see the product as available; on = a pre-order at stock 0). Admin screens always show the real stock. Changed in: product add/edit form (`products/_component/ShowStockSwitch.tsx`), products list (toggle, and tick products for the bulk bar, `useBulkStockVisibilityMutation`), Master Price Sheet (column `showstock`, drawer, Bulk edit).
- `isPreOrder` on order lines is set by the server and never sent back; shown with `components/admin/PreOrderBadge.tsx` on order and sale lists, details and edit screens (`orderDisplayLines`, `toEditableLines` carry it).
- The customers' note (English, Bangla) and the longest wait in days are on `/storefront` ("Pre-order note"). Needs the backend that returns `settings.preOrder`: deploy the backend first.

## Order lists: filters and totals (2026-12-14)
- Orders (tabs Website, All, Manual) and `/sales` share one set of parts: `src/lib/useOrderFilters.ts` (filter values, the request they make, `useTickedRows`), `src/components/admin/orders/OrderFilterBar.tsx` (search, dates, district, payment, method, platform, product, status row with counts) and `OrderResults.tsx` (result bar, totals, empty state). Change a filter there, not in the two lists.
- The address is the only place filters are kept (`src/lib/useUrlFilters.ts`). Only the period's name goes in it; its dates come from today in Bangladesh (`src/lib/datePeriods.ts`). Filters stay when the tab changes.
- A search looks through every date (and on the Website tab through manual sales too) until the user picks "Only <dates>" or chooses dates.
- Filtering, sorting, counts and totals are done by the backend over the whole result. Never add up or sort the page's rows in the browser; only ticked rows are added up here (`orderSummary.ts`). Profit of a row is `profitOfOrder` (Super Admin).
- Ticks belong to the rows on screen: a changed filter or page unticks them, so a bulk delete cannot reach an unseen order.

## Customers (Phase 1 of the customer journey plan, 2026-12-19)
- `/customer-list`: one record per person by mobile number (website, showroom and manual sales together), built by the backend. Tabs `?tab=customers|follow-ups`. Customers tab (`_components/CustomersTab.tsx`): search, sort, filters, stage chips (counted by the backend with the other filters on), whole-result totals, table / phone cards, CSV export (`all=1`). Follow-ups tab (`FollowUpsTab.tsx`): due / coming up / done, Done asks what happened.
- `/customer-list/[id]` (record id, linked account id, `#ref` or phone): totals, orders, history, follow-ups, staff notes, what they buy, birthday (age group), tags, VIP mark, offers on/off, New sale (`/sales/add-sales?phone=`), merge (Super Admin).
- Stage colours and the owner's stage rules in words: `components/admin/customers/stage.ts`. `CustomerBadge` (stage and order count) sits under the name on order and sale lists. `CustomerLookupCard` shows who a typed number is on both sale forms.
- Sale forms: a phone is needed for showroom sales too, or the tick "Would not give a number" (sends `phoneRefused: true`; counted on the backend).
- API `src/redux/store/api/customers/customersApi.ts` (tags `Customer`, `CustomerFollowUp`), types `src/types/customer.types.ts`. Plan: `D:\Projects\khushbuwaala\KHUSHBUWAALA_CUSTOMER_JOURNEY_PLAN.md`.

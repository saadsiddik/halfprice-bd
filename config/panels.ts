/** Menu items for the three panels. `key` is a translation key in messages → panel. */
export type PanelItem = { key: string; href: string; icon: string };

export const userSellingMenu: PanelItem[] = [
  { key: "overview", href: "/dashboard", icon: "LayoutDashboard" },
  { key: "myListings", href: "/dashboard/listings", icon: "Package" },
  { key: "addListing", href: "/dashboard/listings/new", icon: "PlusCircle" },
  { key: "ordersReceived", href: "/dashboard/orders-received", icon: "Inbox" },
  { key: "earnings", href: "/dashboard/earnings", icon: "Wallet" },
  { key: "reviewsReceived", href: "/dashboard/reviews-received", icon: "Star" },
];

export const userBuyingMenu: PanelItem[] = [
  { key: "overview", href: "/dashboard", icon: "LayoutDashboard" },
  { key: "myOrders", href: "/dashboard/orders", icon: "ShoppingBag" },
  { key: "wishlist", href: "/dashboard/wishlist", icon: "Heart" },
  { key: "savedSearches", href: "/dashboard/saved-searches", icon: "BellRing" },
  { key: "addresses", href: "/dashboard/addresses", icon: "MapPin" },
  { key: "reviewsWritten", href: "/dashboard/reviews", icon: "PenLine" },
];

export const userSharedMenu: PanelItem[] = [
  { key: "messages", href: "/dashboard/messages", icon: "MessageCircle" },
  { key: "notifications", href: "/dashboard/notifications", icon: "Bell" },
  { key: "profile", href: "/dashboard/profile", icon: "UserCheck" },
  { key: "settings", href: "/dashboard/settings", icon: "Settings" },
];

export const moderatorMenu: PanelItem[] = [
  { key: "reviewQueue", href: "/moderator", icon: "ListChecks" },
  { key: "reports", href: "/moderator/reports", icon: "Flag" },
  { key: "liveSearch", href: "/moderator/listings", icon: "Search" },
  { key: "activity", href: "/moderator/activity", icon: "Activity" },
];

export const adminMenu: PanelItem[] = [
  { key: "adminDashboard", href: "/admin", icon: "BarChart3" },
  { key: "users", href: "/admin/users", icon: "Users" },
  { key: "moderators", href: "/admin/moderators", icon: "ShieldCheck" },
  { key: "listingsOrders", href: "/admin/listings", icon: "Table" },
  { key: "payments", href: "/admin/payments", icon: "CreditCard" },
  { key: "catalog", href: "/admin/catalog", icon: "Tags" },
  { key: "cms", href: "/admin/cms", icon: "Megaphone" },
  { key: "system", href: "/admin/settings", icon: "Settings" },
  { key: "audit", href: "/admin/audit", icon: "ScrollText" },
];

export const allPanelItems = [...userSellingMenu, ...userBuyingMenu, ...userSharedMenu, ...moderatorMenu, ...adminMenu];

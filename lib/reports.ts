export const REPORT_REASONS = ["fake_discount", "wrong_item", "fraud", "abuse", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_ACTIONS = ["dismiss", "remove_listing", "warn", "suspend_7", "suspend_30"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];

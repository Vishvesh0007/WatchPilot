import { AvailabilityItem, GroupedAvailability } from "./interface";

export const DEFAULT_STALE_THRESHOLD_HOURS = 48;

/**
 * Groups availability items into Subscription -> Free/Ads -> Rent -> Buy
 * and folds stale rows into 'outdated'.
 */
export function groupAvailability(
  items: AvailabilityItem[],
  options: {
    staleThresholdHours?: number;
    now?: Date;
  } = {}
): GroupedAvailability {
  const thresholdHours = options.staleThresholdHours ?? DEFAULT_STALE_THRESHOLD_HOURS;
  const now = options.now ? options.now.getTime() : Date.now();
  const thresholdMs = thresholdHours * 60 * 60 * 1000;

  const grouped: GroupedAvailability = {
    subscription: [],
    freeAds: [],
    rent: [],
    buy: [],
    outdated: [],
    get hasStale() {
      return this.outdated.length > 0;
    },
    get staleItems() {
      return this.outdated;
    },
  };

  for (const item of items) {
    const checkedTime = new Date(item.lastCheckedAt).getTime();
    const isStale = now - checkedTime > thresholdMs;

    if (isStale) {
      grouped.outdated.push(item);
      continue;
    }

    switch (item.type) {
      case "SUBSCRIPTION":
        grouped.subscription.push(item);
        break;
      case "FREE":
      case "ADS":
        grouped.freeAds.push(item);
        break;
      case "RENT":
        grouped.rent.push(item);
        break;
      case "BUY":
        grouped.buy.push(item);
        break;
      default:
        grouped.subscription.push(item);
    }
  }

  return grouped;
}

/**
 * Formats relative time for freshness labels, e.g. "Checked 3 h ago"
 */
export function formatCheckedTime(
  dateInput: Date | string,
  nowDate: Date = new Date()
): string {
  const date = new Date(dateInput);
  const diffMs = nowDate.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (60 * 1000));
  const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));

  if (diffMinutes < 1) return "Checked just now";
  if (diffMinutes < 60) return `Checked ${diffMinutes} m ago`;
  if (diffHours < 24) return `Checked ${diffHours} h ago`;
  if (diffDays === 1) return "Checked yesterday";
  return `Checked ${diffDays} d ago`;
}

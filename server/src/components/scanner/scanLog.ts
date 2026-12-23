// Valid scans are saved on the registration (status "checked-in" plus checkedInAt). Duplicate and invalid
// attempts have no table, so they are kept in a small in-memory log that is lost on restart.
interface ScanLog {
  at: Date;
  result: "valid" | "duplicate" | "invalid";
  ticketCode: string;
  attendeeName?: string;
  tierName?: string;
  eventId?: string;
  organizerId: string;
  note?: string;
}

const MAX_ENTRIES = 200;
const log: ScanLog[] = [];

export const pushLog = (entry: ScanLog) => {
  log.unshift(entry);
  if (log.length > MAX_ENTRIES) log.length = MAX_ENTRIES;
};

/** Duplicate scans by one organizer, optionally for one event. */
export const duplicateScans = (organizerId: string, eventId?: string) =>
  log.filter((l) => l.organizerId === organizerId && (!eventId || l.eventId === eventId) && l.result === "duplicate");

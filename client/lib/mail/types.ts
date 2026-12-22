export type EmailState = "queued" | "sending" | "sent" | "failed" | "dead";

export interface EnqueueArgs {
  to: string | string[];
  cc?: string | string[];
  replyTo?: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  ics?: { filename: string; content: Buffer };
  // A generic file attachment (e.g. a SAP PDF). Unlike `ics`, this rides along
  // as a normal attachment rather than an inline calendar part.
  attachment?: { filename: string; content: Buffer };
  category: string;
  // When set, enqueueEmail checks op_volunteer_roles for the
  // EmailUnsubscribed role and skips the send if found. Also enables the
  // unsubscribe footer so the recipient can opt back in. Omit for system
  // mail (e.g. critical-drop notifications to the VC list, contact-form
  // sends) where opt-out doesn't apply.
  recipientShiftboardId?: number;
  // Optional collapse key — paired enqueues (e.g. assignment + removal
  // for the same volunteer × shift) can share a key. When the second
  // enqueue arrives, callers can supersedeQueuedByDedupeKey first to
  // wipe out the still-queued first email — keeps the inbox quiet for
  // adds that the volunteer reversed before anything actually sent.
  // See #391.
  dedupeKey?: string;
}

export interface EmailRow {
  id: number;
  to: string;
  cc: string | null;
  replyTo: string;
  from: string;
  subject: string;
  bodyText: string;
  bodyHtml: string | null;
  ics: { filename: string; content: Buffer } | null;
  attachment: { filename: string; content: Buffer } | null;
  category: string;
  attempts: number;
  state: EmailState;
}

export interface SendResult {
  ok: boolean;
  permanent?: boolean;
  error?: string;
}

export interface Transport {
  send(row: EmailRow): Promise<SendResult>;
}

// What the worker needs from the queue. Lets us back the worker by either
// the real MySQL queue (production) or an in-memory implementation (tests),
// without the worker holding a reference to a `Pool`.
export interface QueueStore {
  claimNextDue(): Promise<EmailRow | null>;
  markSent(id: number): Promise<void>;
  markTransientFailure(
    id: number,
    attempts: number,
    reason: string
  ): Promise<void>;
  markDead(id: number, reason: string): Promise<void>;
  // True if `to` is the address of a volunteer flagged email_bounced_at (#785).
  isBounced(to: string): Promise<boolean>;
  recentSentCount(withinSeconds: number): Promise<number>;
}

export interface MailConfig {
  from: string;
  defaultReplyTo: string;
  smtpHost: string;
  smtpPort: number;
  // Authenticated submission to a real provider (e.g. Gmail on 465 for the
  // on-playa build, where there is no local Exim/SES relay). When smtpUser is
  // null the transport stays an unauthenticated localhost-relay hop.
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPass: string | null;
  dryRun: boolean;
  // When set: SMTP envelope + To header are rewritten to this single
  // address; Cc is dropped; the body is prepended with a banner showing
  // what the real recipients would have been. The queue row is NOT
  // modified — `op_email_queue.to` / `cc` still record the intended
  // recipients so routing logic stays observable. Unsetting the env
  // (and recreating the container) flips traffic back to live.
  overrideTo: string | null;
  workerDisabled: boolean;
  ratePerMinute: number;
  ratePerDay: number;
  workerTickMs: number;
}

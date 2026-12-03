// Customer messages (backend modules/Messaging, /api/messages).
export type Channel = 'EMAIL' | 'SMS' | 'WHATSAPP';
export type TemplateGroup = 'ORDER' | 'PROMOTION' | 'ACCOUNT' | 'SHOP';
export type AutomationEvent = 'order_placed' | 'order_shipped' | 'order_delivered' | 'order_canceled';

export type SmsInfo = { length: number; unicode: boolean; segments: number };

export type TemplateFields = {
  subject?: string | null;
  preheader?: string | null;
  heading?: string | null;
  body: string;
  buttonText?: string | null;
  buttonUrl?: string | null;
  footer?: string | null;
  html?: string | null;
  enabled: boolean;
  waTemplate?: string | null;
};

export type MessageTemplate = TemplateFields & {
  key: string;
  event: string;
  channel: Channel;
  group: TemplateGroup;
  name: string;
  when: string;
  marketing?: boolean;
  internal?: boolean;
  customized: boolean;
  updatedAt?: string | null;
  variables: string[];
  default: Omit<MessageTemplate, 'default' | 'variables' | 'customized' | 'sms' | 'enabled'>;
  sms: SmsInfo | null;
};

export type Automation = {
  enabled: boolean;
  channels: Record<Channel, boolean>;
  mode: 'all' | 'first';
  order: Channel[];
  delayMinutes: number;
  sources: 'WEBSITE' | 'ALL';
};

export type MessagingSettings = {
  brand: {
    shopName: string; website: string; logoUrl: string; primaryColor: string; accentColor: string; phone: string; whatsapp: string;
    email: string; address: string; facebookPage: string; instagram: string; senderName: string; replyTo: string; footerText: string;
  };
  links: { websiteReview: string; facebookReview: string; googleReview: string };
  automations: Record<AutomationEvent, Automation>;
  quietHours: { enabled: boolean; start: string; end: string };
  limits: { emailPerDay: number; smsPerDay: number; whatsappPerDay: number };
};

export type OutboxSummary = {
  status: Record<string, number>;
  sentToday: Partial<Record<Channel, number>>;
  limits: MessagingSettings['limits'];
  providers: Record<Channel, boolean>;
  live: boolean;
};

export type MessageStatus = 'QUEUED' | 'SENDING' | 'SENT' | 'FAILED' | 'MANUAL' | 'DONE' | 'SKIPPED' | 'CANCELED';

export type MessageLog = {
  id: string;
  event: string;
  channel: Channel;
  templateKey?: string | null;
  to: string;
  toName?: string | null;
  orderId?: string | null;
  invoice?: string | null;
  campaignId?: string | null;
  subject?: string | null;
  body: string;
  html?: string | null;
  status: MessageStatus;
  note?: string | null;
  sendAfter: string;
  sentAt?: string | null;
  provider?: string | null;
  attempts: number;
  createdAt: string;
};

export type Rendered = { subject: string; html: string; text: string; sms: SmsInfo | null; unknown?: string[] };

export type AudienceFilter = {
  who: 'CUSTOMERS' | 'ACCOUNTS' | 'BOTH';
  orderedWithinDays?: number | null;
  notOrderedForDays?: number | null;
  minOrders?: number | null;
  minSpent?: number | null;
  productIds?: string[];
  districts?: string[];
};

export type Campaign = {
  id: string;
  ref?: string | null;
  name: string;
  channel: Channel;
  subject?: string | null;
  preheader?: string | null;
  heading?: string | null;
  body: string;
  buttonText?: string | null;
  buttonUrl?: string | null;
  audience: AudienceFilter;
  couponCode?: string | null;
  status: 'DRAFT' | 'SCHEDULED' | 'SENDING' | 'SENT' | 'CANCELED';
  scheduledAt?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  counts?: { recipients?: number; stopped?: number } | null;
  live?: Partial<Record<MessageStatus, number>>;
  createdAt: string;
};

export type CampaignInput = Omit<Campaign, 'id' | 'ref' | 'status' | 'startedAt' | 'finishedAt' | 'counts' | 'live' | 'createdAt'>;

export type AudiencePreview = { count: number; sample: { contact: string; name: string; orders: number; spent: number }[]; days: number | null; perDay: number };

export type OptOut = { id: string; contact: string; reason?: string | null; createdAt: string };

export type OrderMessages = {
  contact: { name: string; email: string | null; phone: string | null };
  templates: { key: string; event: string; channel: Channel; name: string; text: string }[];
  history: MessageLog[];
};

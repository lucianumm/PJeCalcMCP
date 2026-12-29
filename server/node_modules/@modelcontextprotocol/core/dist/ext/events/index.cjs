const require_chunk = require('../../chunk-CbDLau6x.cjs');
const require_schemas = require('../../schemas-CF5FoF-4.cjs');
let zod_v4 = require("zod/v4");
zod_v4 = require_chunk.__toESM(zod_v4);

//#region src/ext/events/constants.ts
/**
* Wire constants for the MCP Events extension (SEP-3415).
*
* Runtime-neutral: this module imports nothing.
*/
/**
* The identifier a server advertises in `ServerCapabilities.extensions`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_EXTENSION_ID = "io.modelcontextprotocol/events";
/**
* Lists the event types a server offers.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_LIST_METHOD = "events/list";
/**
* Fetches the events of one subscription since a cursor (poll delivery).
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_POLL_METHOD = "events/poll";
/**
* Opens a long-lived stream for one subscription (push delivery).
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_STREAM_METHOD = "events/stream";
/**
* Creates or refreshes a webhook subscription (webhook delivery).
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_SUBSCRIBE_METHOD = "events/subscribe";
/**
* Removes a webhook subscription.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_UNSUBSCRIBE_METHOD = "events/unsubscribe";
/**
* Confirms a push stream, carrying the granted heartbeat interval; sent again mid-stream after a gap.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_ACTIVE_NOTIFICATION = "notifications/events/active";
/**
* Delivers one event occurrence on a push stream.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_EVENT_NOTIFICATION = "notifications/events/event";
/**
* Keeps a push stream alive and advances its cursor while no events match.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_HEARTBEAT_NOTIFICATION = "notifications/events/heartbeat";
/**
* Reports a recoverable failure on a push stream, which stays open.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_ERROR_NOTIFICATION = "notifications/events/error";
/**
* Ends a push subscription from the server side.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EVENTS_TERMINATED_NOTIFICATION = "notifications/events/terminated";
/**
* The header carrying the subscription `id` on every webhook POST.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WEBHOOK_SUBSCRIPTION_ID_HEADER = "X-MCP-Subscription-Id";
/**
* The delivery modes an event type can advertise.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const DELIVERY_MODES = [
	"poll",
	"push",
	"webhook"
];
/**
* The categories a server reports as `deliveryStatus.lastError`, and as `data.reason` of a callback endpoint error.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const DELIVERY_ERROR_CATEGORIES = [
	"connection_refused",
	"timeout",
	"tls_error",
	"http_4xx",
	"http_5xx",
	"challenge_failed"
];

//#endregion
//#region src/ext/events/schemas.ts
const cursor = zod_v4.string().nullable().optional();
const meta = zod_v4.record(zod_v4.string(), zod_v4.unknown()).optional();
const jsonObject = zod_v4.record(zod_v4.string(), zod_v4.unknown());
/**
* One of `poll`, `push`, `webhook`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const DeliveryModeSchema = zod_v4.enum(DELIVERY_MODES);
/**
* One of the six webhook delivery failure categories.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const DeliveryErrorCategorySchema = zod_v4.enum(DELIVERY_ERROR_CATEGORIES);
/**
* An event type as `events/list` describes it.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventDescriptorSchema = zod_v4.looseObject({
	name: zod_v4.string(),
	description: zod_v4.string().optional(),
	delivery: zod_v4.array(DeliveryModeSchema).min(1),
	inputSchema: jsonObject,
	payloadSchema: jsonObject,
	_meta: meta
});
/**
* One delivered event: a poll result entry, the params of `notifications/events/event`, or a webhook event body.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventOccurrenceSchema = zod_v4.looseObject({
	eventId: zod_v4.string(),
	name: zod_v4.string(),
	timestamp: zod_v4.string(),
	data: jsonObject,
	cursor,
	_meta: meta
});
/**
* The error object of `notifications/events/error`, `notifications/events/terminated` and the webhook `terminated` body.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventsErrorObjectSchema = zod_v4.looseObject({
	code: zod_v4.number().int(),
	message: zod_v4.string(),
	data: jsonObject.optional()
});
/**
* Params of `events/list`: the pagination params every list request takes.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const ListEventsRequestParamsSchema = require_schemas.PaginatedRequestParamsSchema;
/**
* Result of `events/list`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const ListEventsResultSchema = zod_v4.looseObject({
	...require_schemas.PaginatedResultSchema.shape,
	events: zod_v4.array(EventDescriptorSchema)
});
const subscriptionRequestFields = {
	...require_schemas.BaseRequestParamsSchema.shape,
	name: zod_v4.string(),
	arguments: jsonObject.optional(),
	cursor,
	maxAgeMs: zod_v4.number().int().nonnegative().optional()
};
/**
* Params of `events/poll`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const PollEventsRequestParamsSchema = zod_v4.looseObject({
	...subscriptionRequestFields,
	maxEvents: zod_v4.number().int().min(1).optional()
});
/**
* Result of `events/poll`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const PollEventsResultSchema = zod_v4.looseObject({
	...require_schemas.ResultSchema.shape,
	events: zod_v4.array(EventOccurrenceSchema),
	cursor,
	truncated: zod_v4.boolean().optional(),
	hasMore: zod_v4.boolean().optional(),
	nextPollMs: zod_v4.number().int().nonnegative().optional()
});
/**
* Params of `events/stream`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const StreamEventsRequestParamsSchema = zod_v4.looseObject({
	...subscriptionRequestFields,
	heartbeatMs: zod_v4.number().int().min(1).optional()
});
/**
* Result of `events/stream`: the empty final frame when the server closes the stream.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const StreamEventsResultSchema = zod_v4.looseObject(require_schemas.ResultSchema.shape);
/**
* The `delivery` object of `events/subscribe`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WebhookDeliverySchema = zod_v4.looseObject({
	mode: zod_v4.literal("webhook"),
	url: zod_v4.string(),
	secret: zod_v4.string()
});
/**
* The `delivery` object of `events/unsubscribe`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WebhookTargetSchema = zod_v4.looseObject({ url: zod_v4.string() });
/**
* Params of `events/subscribe`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const SubscribeEventsRequestParamsSchema = zod_v4.looseObject({
	...subscriptionRequestFields,
	delivery: WebhookDeliverySchema,
	ttlMs: zod_v4.number().int().nonnegative().nullable().optional()
});
/**
* Webhook delivery health, as an `events/subscribe` refresh may report it.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const DeliveryStatusSchema = zod_v4.looseObject({
	active: zod_v4.boolean(),
	lastDeliveryAt: zod_v4.string().nullable().optional(),
	lastError: DeliveryErrorCategorySchema.nullable().optional(),
	failedSince: zod_v4.string().optional(),
	throttled: zod_v4.boolean().optional(),
	retryAfterMs: zod_v4.number().int().nonnegative().optional()
});
/**
* Result of `events/subscribe`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const SubscribeEventsResultSchema = zod_v4.looseObject({
	...require_schemas.ResultSchema.shape,
	id: zod_v4.string(),
	refreshBefore: zod_v4.string().nullable(),
	cursor,
	truncated: zod_v4.boolean().optional(),
	deliveryStatus: DeliveryStatusSchema.optional()
});
/**
* Params of `events/unsubscribe`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const UnsubscribeEventsRequestParamsSchema = zod_v4.looseObject({
	...require_schemas.BaseRequestParamsSchema.shape,
	name: zod_v4.string(),
	arguments: jsonObject.optional(),
	delivery: WebhookTargetSchema
});
/**
* Result of `events/unsubscribe`: an empty result.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const UnsubscribeEventsResultSchema = zod_v4.looseObject(require_schemas.ResultSchema.shape);
/**
* Params of `notifications/events/active`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventsActiveNotificationParamsSchema = zod_v4.looseObject({
	cursor,
	truncated: zod_v4.boolean().optional(),
	heartbeatMs: zod_v4.number().int().min(1),
	_meta: meta
});
/**
* Params of `notifications/events/event`: one event occurrence.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventNotificationParamsSchema = EventOccurrenceSchema;
/**
* Params of `notifications/events/heartbeat`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventsHeartbeatNotificationParamsSchema = zod_v4.looseObject({
	cursor,
	_meta: meta
});
const errorNotificationFields = {
	error: EventsErrorObjectSchema,
	_meta: meta
};
/**
* Params of `notifications/events/error`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventsErrorNotificationParamsSchema = zod_v4.looseObject(errorNotificationFields);
/**
* Params of `notifications/events/terminated`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventsTerminatedNotificationParamsSchema = zod_v4.looseObject(errorNotificationFields);
/**
* Webhook control body: a gap between refreshes, with the fresh cursor to persist.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WebhookGapBodySchema = zod_v4.looseObject({
	type: zod_v4.literal("gap"),
	cursor
});
/**
* Webhook control body: the subscription has ended.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WebhookTerminatedBodySchema = zod_v4.looseObject({
	type: zod_v4.literal("terminated"),
	error: EventsErrorObjectSchema
});
/**
* Webhook control body: the endpoint verification challenge, echoed back in a `2xx` body.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WebhookVerificationBodySchema = zod_v4.looseObject({
	type: zod_v4.literal("verification"),
	challenge: zod_v4.string()
});
/**
* Any webhook control body; a webhook body without a top-level `type` is an event occurrence.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const WebhookControlBodySchema = zod_v4.discriminatedUnion("type", [
	WebhookGapBodySchema,
	WebhookTerminatedBodySchema,
	WebhookVerificationBodySchema
]);
/**
* The value at `capabilities.extensions["io.modelcontextprotocol/events"]`.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
const EventsCapabilitySchema = zod_v4.looseObject({ listChanged: zod_v4.boolean().optional() });

//#endregion
//#region src/ext/events/capability.ts
/**
* Reads the Events extension capability out of a peer's advertised
* capabilities, returning `undefined` when the peer does not advertise the
* extension or advertises a malformed value.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
function eventsCapabilityOf(capabilities) {
	const declared = capabilities?.extensions?.[EVENTS_EXTENSION_ID];
	if (declared === void 0) return;
	const parsed = EventsCapabilitySchema.safeParse(declared);
	return parsed.success ? parsed.data : void 0;
}

//#endregion
exports.DELIVERY_ERROR_CATEGORIES = DELIVERY_ERROR_CATEGORIES;
exports.DELIVERY_MODES = DELIVERY_MODES;
exports.DeliveryErrorCategorySchema = DeliveryErrorCategorySchema;
exports.DeliveryModeSchema = DeliveryModeSchema;
exports.DeliveryStatusSchema = DeliveryStatusSchema;
exports.EVENTS_ACTIVE_NOTIFICATION = EVENTS_ACTIVE_NOTIFICATION;
exports.EVENTS_ERROR_NOTIFICATION = EVENTS_ERROR_NOTIFICATION;
exports.EVENTS_EVENT_NOTIFICATION = EVENTS_EVENT_NOTIFICATION;
exports.EVENTS_EXTENSION_ID = EVENTS_EXTENSION_ID;
exports.EVENTS_HEARTBEAT_NOTIFICATION = EVENTS_HEARTBEAT_NOTIFICATION;
exports.EVENTS_LIST_METHOD = EVENTS_LIST_METHOD;
exports.EVENTS_POLL_METHOD = EVENTS_POLL_METHOD;
exports.EVENTS_STREAM_METHOD = EVENTS_STREAM_METHOD;
exports.EVENTS_SUBSCRIBE_METHOD = EVENTS_SUBSCRIBE_METHOD;
exports.EVENTS_TERMINATED_NOTIFICATION = EVENTS_TERMINATED_NOTIFICATION;
exports.EVENTS_UNSUBSCRIBE_METHOD = EVENTS_UNSUBSCRIBE_METHOD;
exports.EventDescriptorSchema = EventDescriptorSchema;
exports.EventNotificationParamsSchema = EventNotificationParamsSchema;
exports.EventOccurrenceSchema = EventOccurrenceSchema;
exports.EventsActiveNotificationParamsSchema = EventsActiveNotificationParamsSchema;
exports.EventsCapabilitySchema = EventsCapabilitySchema;
exports.EventsErrorNotificationParamsSchema = EventsErrorNotificationParamsSchema;
exports.EventsErrorObjectSchema = EventsErrorObjectSchema;
exports.EventsHeartbeatNotificationParamsSchema = EventsHeartbeatNotificationParamsSchema;
exports.EventsTerminatedNotificationParamsSchema = EventsTerminatedNotificationParamsSchema;
exports.ListEventsRequestParamsSchema = ListEventsRequestParamsSchema;
exports.ListEventsResultSchema = ListEventsResultSchema;
exports.PollEventsRequestParamsSchema = PollEventsRequestParamsSchema;
exports.PollEventsResultSchema = PollEventsResultSchema;
exports.StreamEventsRequestParamsSchema = StreamEventsRequestParamsSchema;
exports.StreamEventsResultSchema = StreamEventsResultSchema;
exports.SubscribeEventsRequestParamsSchema = SubscribeEventsRequestParamsSchema;
exports.SubscribeEventsResultSchema = SubscribeEventsResultSchema;
exports.UnsubscribeEventsRequestParamsSchema = UnsubscribeEventsRequestParamsSchema;
exports.UnsubscribeEventsResultSchema = UnsubscribeEventsResultSchema;
exports.WEBHOOK_SUBSCRIPTION_ID_HEADER = WEBHOOK_SUBSCRIPTION_ID_HEADER;
exports.WebhookControlBodySchema = WebhookControlBodySchema;
exports.WebhookDeliverySchema = WebhookDeliverySchema;
exports.WebhookGapBodySchema = WebhookGapBodySchema;
exports.WebhookTargetSchema = WebhookTargetSchema;
exports.WebhookTerminatedBodySchema = WebhookTerminatedBodySchema;
exports.WebhookVerificationBodySchema = WebhookVerificationBodySchema;
exports.eventsCapabilityOf = eventsCapabilityOf;
//# sourceMappingURL=index.cjs.map
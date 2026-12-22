import { vt as StandardSchemaWithJSON } from "../../index-Bj7RoF1X.cjs";
import { _ as EventsError, a as EventContext, c as EventInput, d as WebhookRedelivery, f as WebhookSendOutcome, g as WebhookSubscriptionStore, h as WebhookSubscriptionRecord, i as EmitOnlyEventHandle, l as EventResult, m as WebhookSender, n as CheckEventDefinition, o as EventDefinition, p as WebhookSendRequest, r as EmitOnlyEventDefinition, s as EventHandle, t as CheckContext, u as EventsOptions, v as EventsErrorKind } from "../../types-DE-Bff-b.cjs";
import { n as ServerExtensionContext, t as ServerExtension } from "../../extension-DG5hso9S.cjs";
import { DELIVERY_ERROR_CATEGORIES, DELIVERY_MODES, DeliveryErrorCategory, DeliveryMode, DeliveryStatus, EVENTS_ACTIVE_NOTIFICATION, EVENTS_ERROR_NOTIFICATION, EVENTS_EVENT_NOTIFICATION, EVENTS_EXTENSION_ID, EVENTS_HEARTBEAT_NOTIFICATION, EVENTS_LIST_METHOD, EVENTS_POLL_METHOD, EVENTS_STREAM_METHOD, EVENTS_SUBSCRIBE_METHOD, EVENTS_TERMINATED_NOTIFICATION, EVENTS_UNSUBSCRIBE_METHOD, EventDescriptor, EventNotificationParams, EventOccurrence, EventsActiveNotificationParams, EventsCapability, EventsErrorNotificationParams, EventsErrorObject, EventsHeartbeatNotificationParams, EventsTerminatedNotificationParams, ListEventsRequestParams, ListEventsResult, PollEventsRequestParams, PollEventsResult, StreamEventsRequestParams, StreamEventsResult, SubscribeEventsRequestParams, SubscribeEventsResult, UnsubscribeEventsRequestParams, UnsubscribeEventsResult, WEBHOOK_SUBSCRIPTION_ID_HEADER, WebhookControlBody, WebhookDelivery, WebhookGapBody, WebhookTarget, WebhookTerminatedBody, WebhookVerificationBody } from "@modelcontextprotocol/core/ext/events";

//#region src/ext/events/extension.d.ts

type DefaultSchema = StandardSchemaWithJSON<Record<string, unknown>>;
/**
 * The MCP Events extension (SEP-3415). Register event types with
 * {@linkcode EventsExtension.registerEvent}, and pass the extension in each
 * server's `extensions` option (`new McpServer(info, { extensions: [events] })`);
 * one instance serves any number of servers. Events is served only on protocol
 * revision `2026-07-28` and later.
 *
 * Experimental: Events (SEP-3415) is new; this API may change in a minor release.
 *
 * @experimental
 */
declare class EventsExtension implements ServerExtension {
  #private;
  readonly id = "io.modelcontextprotocol/events";
  /** Throws `TypeError` for an invalid option, including webhook options set only in part. */
  constructor(options?: EventsOptions);
  /**
   * Serves these event types on a server that lists this extension in
   * `extensions`: the server calls it once, while it is constructed, and
   * advertises the extension as `{}`. A legacy `initialize` result does not
   * advertise Events, and a server serving an earlier revision than
   * `2026-07-28` answers well-formed `events/*` requests with `-32601`.
   */
  setup(ctx: ServerExtensionContext): void;
  /**
   * Registers an event type: pass `check` for the default kind, or
   * `emitOnly: true` and call `emit()` on the returned handle. A mistake in
   * the definition throws `TypeError`, as does registering a name again with
   * the same schemas; a schema that cannot be converted to JSON Schema
   * throws an `Error`. Registering it with a different `inputSchema` or
   * `payloadSchema` replaces the event type and ends its live subscriptions
   * with an `unsupported` error (`reason: 'schema_changed'`).
   */
  registerEvent<I extends StandardSchemaWithJSON = DefaultSchema, P extends StandardSchemaWithJSON = DefaultSchema>(name: string, definition: EmitOnlyEventDefinition<I, P>): EmitOnlyEventHandle<StandardSchemaWithJSON.InferInput<P>>;
  registerEvent<I extends StandardSchemaWithJSON = DefaultSchema, P extends StandardSchemaWithJSON = DefaultSchema>(name: string, definition: CheckEventDefinition<I, P>): EventHandle;
  /**
   * Waits for every webhook fan-out pass, and every replay of a new emit-only subscription, started so far to run,
   * for every termination applied for a subscribe or refresh given up on after 60 seconds to have its delete answered
   * or be given up on, and for every event POST and `gap` or `terminated` body to be acknowledged, refused (410 or
   * 413) or abandoned after its last retry, or handed to `webhookRetryQueue` once that call settles, including work
   * started while it waits.
   * A POST or `webhookRetryQueue` call unanswered more than 60 seconds after it started, or a pass or replay that has
   * made no progress for more than 60 seconds, such as one the host dropped when the request that started it ended,
   * counts as failed the next time webhook delivery is used; a waiting `settled()` looks once a second. It does not
   * wait for messages held while a subscription's delivery is suspended, `check` loops, expiry timers, push or poll.
   * It rejects with the signal's reason once `signal` aborts, and resolves at once without webhook delivery.
   *
   * For hosts that freeze or end the process once a request is answered: `await` it after `emit()`, or pass it to
   * `waitUntil` with a `signal` that ends it within the host's time limit.
   *
   * Experimental: Events (SEP-3415) is new; this API may change in a minor release.
   *
   * @experimental
   */
  settled(options?: {
    signal?: AbortSignal;
  }): Promise<void>;
  /**
   * Makes the next attempt of a webhook event POST that `webhookRetryQueue` was given, on any server that shares
   * the webhook store. It reads the subscription's record from the store, and drops the redelivery without a report
   * when the record is gone, expired or was created again since. Otherwise it POSTs `body` again under `webhookId`,
   * with a new timestamp and a signature from the record's current secret (and the previous one during a rotation's
   * grace window). A 2xx or 410 ends it; a 413 is reported to `onerror`. After any other failure it hands the
   * redelivery back with one more attempt and the next wait in `webhookRetryDelaysMs`, to this server's
   * `webhookRetryQueue` (resolving once that call settles), or, without one, attempts it again in this process
   * after the wait; once no wait is left the event is abandoned and reported to `onerror`. A sender that rejects
   * is reported to `onerror` and counts as such a failure. It leaves the delivery status, suspension and refresh
   * cursor to the process that delivers the subscription's events.
   *
   * It signs and sends the body the redelivery carries, so protect the queue as you protect the webhook store.
   *
   * It rejects when the store does, and when its hand-back to `webhookRetryQueue` rejects, throws or has not
   * settled 60 seconds after it was made (by the next time webhook delivery is used), with that error and no
   * attempt in this process, so the host's queue delivers its message again. It rejects with `TypeError` without
   * webhook delivery, for a redelivery whose fields have the wrong types, and for a body over 262 144 bytes or one
   * that is not a JSON object with a string `eventId`.
   *
   * Experimental: Events (SEP-3415) is new; this API may change in a minor release.
   *
   * @experimental
   */
  redeliver(redelivery: WebhookRedelivery): Promise<void>;
}
//#endregion
//#region src/ext/events/store.d.ts
/**
 * The default {@linkcode WebhookSubscriptionStore}: webhook subscriptions in
 * this process's memory. They are lost on restart, and replicas do not share
 * them; give replicas one shared store instead.
 *
 * Experimental: Events (SEP-3415) is new; this API may change in a minor release.
 *
 * @experimental
 */
declare class InMemoryWebhookSubscriptionStore implements WebhookSubscriptionStore {
  #private;
  get(id: string): Promise<WebhookSubscriptionRecord | undefined>;
  put(record: WebhookSubscriptionRecord): Promise<void>;
  delete(id: string): Promise<boolean>;
  listByName(name: string): AsyncIterable<WebhookSubscriptionRecord>;
}
//#endregion
export { type CheckContext, type CheckEventDefinition, DELIVERY_ERROR_CATEGORIES, DELIVERY_MODES, type DeliveryErrorCategory, type DeliveryMode, type DeliveryStatus, EVENTS_ACTIVE_NOTIFICATION, EVENTS_ERROR_NOTIFICATION, EVENTS_EVENT_NOTIFICATION, EVENTS_EXTENSION_ID, EVENTS_HEARTBEAT_NOTIFICATION, EVENTS_LIST_METHOD, EVENTS_POLL_METHOD, EVENTS_STREAM_METHOD, EVENTS_SUBSCRIBE_METHOD, EVENTS_TERMINATED_NOTIFICATION, EVENTS_UNSUBSCRIBE_METHOD, type EmitOnlyEventDefinition, type EmitOnlyEventHandle, type EventContext, type EventDefinition, type EventDescriptor, type EventHandle, type EventInput, type EventNotificationParams, type EventOccurrence, type EventResult, type EventsActiveNotificationParams, type EventsCapability, EventsError, type EventsErrorKind, type EventsErrorNotificationParams, type EventsErrorObject, EventsExtension, type EventsHeartbeatNotificationParams, type EventsOptions, type EventsTerminatedNotificationParams, InMemoryWebhookSubscriptionStore, type ListEventsRequestParams, type ListEventsResult, type PollEventsRequestParams, type PollEventsResult, type StreamEventsRequestParams, type StreamEventsResult, type SubscribeEventsRequestParams, type SubscribeEventsResult, type UnsubscribeEventsRequestParams, type UnsubscribeEventsResult, WEBHOOK_SUBSCRIPTION_ID_HEADER, type WebhookControlBody, type WebhookDelivery, type WebhookGapBody, type WebhookRedelivery, type WebhookSendOutcome, type WebhookSendRequest, type WebhookSender, type WebhookSubscriptionRecord, type WebhookSubscriptionStore, type WebhookTarget, type WebhookTerminatedBody, type WebhookVerificationBody };
//# sourceMappingURL=index.d.cts.map
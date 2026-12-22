const require_chunk = require('../../chunk-Bnu9O96Y.cjs');
const require_src = require('../../src-DKH-cFD5.cjs');
const require_modernOnlyExtensions = require('../../modernOnlyExtensions-I6hQslkw.cjs');
const require_streamingMethods = require('../../streamingMethods-DVNOKZVo.cjs');
let _modelcontextprotocol_core_ext_events = require("@modelcontextprotocol/core/ext/events");
let _modelcontextprotocol_core_internal = require("@modelcontextprotocol/core/internal");

//#region ../core-internal/src/ext/events/canonicalJson.ts
function serialize(json) {
	if (Array.isArray(json)) return `[${json.map((item) => serialize(item)).join(",")}]`;
	if (typeof json !== "object" || json === null) return JSON.stringify(json);
	return `{${Object.keys(json).toSorted().map((name) => `${JSON.stringify(name)}:${serialize(json[name])}`).join(",")}}`;
}
function canonicalJson(value) {
	const text = JSON.stringify(value);
	if (text === void 0) throw new TypeError("canonicalJson: the value has no JSON text");
	return serialize(JSON.parse(text));
}

//#endregion
//#region ../core-internal/src/ext/events/codes.ts
const EVENTS_ERROR_CODES = {
	invalidParams: -32602,
	notFound: -32023,
	forbidden: -32024,
	resourceExhausted: -32025,
	unsupported: -32026,
	callbackEndpointError: -32027
};

//#endregion
//#region ../core-internal/src/ext/events/errors.ts
function kindOf(code) {
	return Object.keys(EVENTS_ERROR_CODES).find((kind) => EVENTS_ERROR_CODES[kind] === code);
}
/**
* An Events (SEP-3415) error. It crosses the wire as an error response, and inside
* `notifications/events/error`, `notifications/events/terminated` and the webhook `terminated` body.
*
* Branch on {@linkcode EventsError.kind}: it is the API. The inherited `code` is the SEP's code for that kind.
* `instanceof` checks are brand-matched and work across separately bundled copies of the SDK.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
var EventsError = class EventsError extends require_src.ProtocolError {
	static {
		Object.defineProperty(this, "mcpBrand", { value: "mcp.EventsError" });
	}
	constructor(kind, message, data) {
		super(EVENTS_ERROR_CODES[kind], message, data);
	}
	/** What went wrong. */
	get kind() {
		return kindOf(this.code);
	}
	/**
	* The `EventsError` for a `ProtocolError` received from an `events/*` request, by its code;
	* `undefined` for a code outside the Events error table. Data that is not an object is dropped.
	*/
	static fromProtocolError(error) {
		const kind = kindOf(error.code);
		if (kind === void 0) return void 0;
		const { data } = error;
		const objectData = typeof data === "object" && data !== null && !Array.isArray(data) ? data : void 0;
		return new EventsError(kind, error.message, objectData);
	}
};

//#endregion
//#region ../core-internal/src/ext/events/webhookSignature.ts
const SECRET_PREFIX = "whsec_";
const PADDED_BASE64 = /^(?:[\d+/A-Za-z]{4})*(?:[\d+/A-Za-z]{2}==|[\d+/A-Za-z]{3}=)?$/;
const encoder$3 = new TextEncoder();
function toBase64(bytes) {
	let binary = "";
	for (const byte of bytes) binary += String.fromCodePoint(byte);
	return btoa(binary);
}
function randomBytes(length) {
	return globalThis.crypto.getRandomValues(new Uint8Array(length));
}
async function hmacSignatures(secrets, webhookId, timestampSeconds, body) {
	const content = encoder$3.encode(`${webhookId}.${timestampSeconds}.${body}`);
	return Promise.all(secrets.map(async (secret) => {
		const key = await globalThis.crypto.subtle.importKey("raw", new Uint8Array(secret), {
			name: "HMAC",
			hash: "SHA-256"
		}, false, ["sign"]);
		return toBase64(new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, content)));
	}));
}
function parseWebhookSecret(secret) {
	if (!secret.startsWith(SECRET_PREFIX)) return void 0;
	const encoded = secret.slice(6);
	if (!PADDED_BASE64.test(encoded)) return void 0;
	const bytes = Uint8Array.from(atob(encoded), (char) => char.codePointAt(0));
	return bytes.length >= 24 && bytes.length <= 64 ? bytes : void 0;
}
function generateWebhookId(controlType) {
	const random = toBase64(randomBytes(16)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
	return controlType === void 0 ? `msg_${random}` : `msg_${controlType}_${random}`;
}
async function signWebhook(secrets, webhookId, timestampSeconds, body) {
	return (await hmacSignatures(secrets, webhookId, timestampSeconds, body)).map((signature) => `v1,${signature}`).join(" ");
}
function timingSafeEqualString(a, b) {
	if (a.length !== b.length) return false;
	let difference = 0;
	for (let index = 0; index < a.length; index++) difference |= a.codePointAt(index) ^ b.codePointAt(index);
	return difference === 0;
}

//#endregion
//#region src/ext/events/emitBuffer.ts
const CURSOR = /^e([0-9a-f]{8})\.(0|[1-9]\d*)$/;
function newEpoch() {
	return globalThis.crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, "0");
}
var EmitBuffer = class {
	#maxAgeMs;
	#maxEvents;
	#now;
	#rings = /* @__PURE__ */ new Map();
	#epoch;
	constructor(limits, now = () => Date.now()) {
		this.#maxAgeMs = limits.maxAgeMs;
		this.#maxEvents = limits.maxEvents;
		this.#now = now;
	}
	get maxEvents() {
		return this.#maxEvents;
	}
	append(name, event) {
		let ring = this.#rings.get(name);
		if (ring === void 0) {
			ring = {
				entries: [],
				last: 0,
				evicted: 0
			};
			this.#rings.set(name, ring);
		}
		const previous = this.#format(ring.last);
		ring.last += 1;
		ring.entries.push({
			at: this.#now(),
			event
		});
		this.#evict(ring);
		return previous;
	}
	head(name) {
		return this.#format(this.#rings.get(name)?.last ?? 0);
	}
	read(name, cursor, options) {
		const ring = this.#rings.get(name) ?? {
			entries: [],
			last: 0,
			evicted: 0
		};
		this.#evict(ring);
		if (cursor === null) return {
			events: [],
			cursor: this.#format(ring.last),
			truncated: false,
			hasMore: false
		};
		const parsed = this.#parse(cursor);
		const valid = parsed !== void 0 && parsed >= ring.evicted && parsed <= ring.last;
		const evicted = parsed !== void 0 && parsed < ring.evicted;
		let index = valid ? parsed - ring.evicted : 0;
		let skipped = evicted;
		if (options.maxAgeMs !== void 0) {
			const floor = this.#now() - options.maxAgeMs;
			while (index < ring.entries.length && ring.entries[index].at < floor) {
				index += 1;
				skipped = true;
			}
		}
		if (!valid && !evicted) {
			const position$1 = ring.evicted + index;
			return {
				events: [],
				cursor: this.#format(position$1),
				truncated: true,
				hasMore: position$1 < ring.last
			};
		}
		const events = [];
		while (index < ring.entries.length && events.length < options.maxEvents) {
			const selected = options.select(ring.entries[index].event);
			index += 1;
			if (selected !== void 0) events.push(selected);
		}
		const position = ring.evicted + index;
		return {
			events,
			cursor: this.#format(position),
			truncated: skipped,
			hasMore: position < ring.last
		};
	}
	serves(name, cursor) {
		if (cursor === null) return true;
		const ring = this.#rings.get(name) ?? {
			entries: [],
			last: 0,
			evicted: 0
		};
		this.#evict(ring);
		const parsed = this.#parse(cursor);
		return parsed !== void 0 && parsed >= ring.evicted && parsed <= ring.last;
	}
	sizes() {
		const sizes = {};
		for (const [name, ring] of this.#rings) {
			this.#evict(ring);
			sizes[name] = ring.entries.length;
		}
		return sizes;
	}
	drop(name) {
		const ring = this.#rings.get(name);
		if (ring === void 0) return;
		ring.entries.length = 0;
		ring.evicted = ring.last;
	}
	clear() {
		this.#rings.clear();
		this.#epoch = void 0;
	}
	#evict(ring) {
		const floor = this.#now() - this.#maxAgeMs;
		let drop = 0;
		while (drop < ring.entries.length && (ring.entries.length - drop > this.#maxEvents || ring.entries[drop].at < floor)) drop += 1;
		if (drop === 0) return;
		ring.entries.splice(0, drop);
		ring.evicted += drop;
	}
	#currentEpoch() {
		this.#epoch ??= newEpoch();
		return this.#epoch;
	}
	#format(sequence) {
		return `e${this.#currentEpoch()}.${sequence}`;
	}
	#parse(cursor) {
		const match = CURSOR.exec(cursor);
		if (match === null || match[1] !== this.#currentEpoch()) return void 0;
		const sequence = Number(match[2]);
		return Number.isSafeInteger(sequence) ? sequence : void 0;
	}
};

//#endregion
//#region src/ext/events/eraGate.ts
function assertModernServer(server) {
	if (!require_src.isModernProtocolVersion(server.getNegotiatedProtocolVersion() ?? "")) throw new require_src.ProtocolError(require_src.ProtocolErrorCode.MethodNotFound, "Method not found");
}

//#endregion
//#region src/ext/events/context.ts
function makeContext(fields) {
	const { name, subscriptionId, principal, mode, signal, maxEvents, maxAgeMs } = fields;
	return Object.freeze({
		name,
		subscriptionId,
		principal,
		mode,
		signal,
		...maxEvents === void 0 ? {} : { maxEvents },
		...maxAgeMs === void 0 ? {} : { maxAgeMs }
	});
}

//#endregion
//#region src/ext/events/leases.ts
const MAX_TIMER_DELAY_MS$3 = 2 ** 31 - 1;
const encoder$2 = new TextEncoder();
async function leaseKey(principal, name, args) {
	const digest = await globalThis.crypto.subtle.digest("SHA-256", encoder$2.encode(canonicalJson([
		principal,
		name,
		args
	])));
	let binary = "";
	for (const byte of new Uint8Array(digest)) binary += String.fromCodePoint(byte);
	return btoa(binary);
}
var LeaseTable = class {
	#slots = /* @__PURE__ */ new Map();
	#ttlMs;
	#onExpire;
	#now;
	constructor(ttlMs, onExpire, now = () => Date.now()) {
		this.#ttlMs = ttlMs;
		this.#onExpire = onExpire;
		this.#now = now;
	}
	get size() {
		this.#expireDue();
		return this.#slots.size;
	}
	get(key) {
		this.#expireIfDue(key);
		return this.#slots.get(key)?.lease;
	}
	countOf(principal) {
		this.#expireDue();
		let count = 0;
		for (const { lease } of this.#slots.values()) if (lease.principal === principal) count += 1;
		return count;
	}
	touch(key, create) {
		this.#expireIfDue(key);
		const existing = this.#slots.get(key);
		if (existing !== void 0) {
			existing.expiresAt = this.#now() + this.#ttlMs;
			return {
				lease: existing.lease,
				created: false
			};
		}
		const slot = {
			lease: create(),
			expiresAt: this.#now() + this.#ttlMs
		};
		this.#slots.set(key, slot);
		this.#arm(key, slot);
		return {
			lease: slot.lease,
			created: true
		};
	}
	forEach(name, fn) {
		this.#expireDue();
		for (const { lease } of this.#slots.values()) if (lease.name === name) fn(lease);
	}
	delete(key) {
		const slot = this.#slots.get(key);
		if (slot === void 0) return;
		clearTimeout(slot.timer);
		this.#slots.delete(key);
	}
	clear() {
		for (const slot of this.#slots.values()) clearTimeout(slot.timer);
		this.#slots.clear();
	}
	#arm(key, slot) {
		const delay = Math.min(Math.max(slot.expiresAt - this.#now(), 0), MAX_TIMER_DELAY_MS$3);
		slot.timer = setTimeout(() => this.#fire(key, slot), delay);
		slot.timer.unref?.();
	}
	#fire(key, slot) {
		if (this.#slots.get(key) !== slot) return;
		if (slot.expiresAt > this.#now()) {
			this.#arm(key, slot);
			return;
		}
		this.#expire(key, slot);
	}
	#expireIfDue(key) {
		const slot = this.#slots.get(key);
		if (slot !== void 0 && slot.expiresAt <= this.#now()) this.#expire(key, slot);
	}
	#expireDue() {
		const now = this.#now();
		const due = [...this.#slots].filter(([, slot]) => slot.expiresAt <= now);
		for (const [key, slot] of due) this.#expire(key, slot);
	}
	#expire(key, slot) {
		if (this.#slots.get(key) !== slot) return;
		clearTimeout(slot.timer);
		this.#slots.delete(key);
		this.#onExpire(slot.lease);
	}
};

//#endregion
//#region src/ext/events/webhookEngine.ts
const DEFAULT_RETRY_DELAYS_MS = [
	5e3,
	3e4,
	12e4,
	3e5
];
const FINAL_STATUSES = new Set([410, 413]);
const MAX_BODY_BYTES = 262144;
const MAX_HELD_MESSAGES = 1e4;
const PAST_THE_CAP = `past the ${MAX_HELD_MESSAGES} messages it holds waiting, retrying or parked`;
const MAX_IN_FLIGHT_PER_SUBSCRIPTION = 10;
const ABANDON_REPORT_INTERVAL_MS = 6e4;
const SUSPENSION_WINDOW_MINUTES = 60;
const MINUTE_MS = 6e4;
const SUSPENSION_MIN_ATTEMPTS = 100;
const SUSPENSION_FAILURE_PERCENT = 95;
const FAILED_VERIFICATION_MS = 6e4;
const VERIFICATIONS_PER_WINDOW = 10;
const PRINCIPAL_FAILURES_PER_WINDOW = 3;
const PRINCIPAL_VERIFICATIONS_AT_ONCE = 3;
const PRINCIPAL_FAILURES_ANYWHERE = 10;
const VERIFICATION_WINDOW_MS = 6e4;
const QUEUE_FULL_RETRY_MS = 5e3;
const MAX_REMEMBERED = 1e4;
const MAX_TIMER_DELAY_MS$2 = 2 ** 31 - 1;
const SWEEP_RETRY_MS = 6e4;
const STRANDED_AFTER_MS = 6e4;
const OVERDUE_MS = 1e3;
const RECOVER_EVERY_MS = 1e3;
const encoder$1 = new TextEncoder();
function since(times, start) {
	while (times[0] !== void 0 && times[0] <= start) times.shift();
	return times;
}
function untilBelow(times, limit, start) {
	return times.length >= limit ? times[times.length - limit] - start : void 0;
}
function hostKeyOf(principal, url) {
	return `${principal}\u0000${new URL(url).hostname.toLowerCase()}`;
}
function remember(map, key, value, stale) {
	map.delete(key);
	for (const [held, entry] of map) {
		if (!stale(entry)) break;
		map.delete(held);
	}
	if (map.size >= MAX_REMEMBERED) {
		for (const [held, entry] of map) if (stale(entry)) map.delete(held);
		if (map.size >= MAX_REMEMBERED) map.delete(map.keys().next().value);
	}
	map.set(key, value);
}
function noteFailure(failures, key, now) {
	const start = now - VERIFICATION_WINDOW_MS;
	const times = since(failures.get(key) ?? [], start);
	times.push(now);
	remember(failures, key, times, (held) => (held.at(-1) ?? start) <= start);
}
function unref$2(timer) {
	timer.unref?.();
	return timer;
}
function byteLength(text) {
	return encoder$1.encode(text).byteLength;
}
function isSuccess(status) {
	return status >= 200 && status < 300;
}
function isRetryable(outcome) {
	return "error" in outcome || !isSuccess(outcome.status) && !FINAL_STATUSES.has(outcome.status);
}
function toError(error) {
	return error instanceof Error ? error : new Error(String(error));
}
function eventIdOf(body) {
	try {
		return String(JSON.parse(body)?.eventId);
	} catch {
		return "undefined";
	}
}
function signingKey(secret) {
	const key = parseWebhookSecret(secret);
	if (key === void 0) throw new TypeError("a webhook secret is not a Standard Webhooks secret (whsec_ and base64 of 24 to 64 bytes)");
	return key;
}
function challengeNonce() {
	let binary = "";
	for (const byte of globalThis.crypto.getRandomValues(new Uint8Array(32))) binary += String.fromCodePoint(byte);
	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
function echoes(outcome, challenge) {
	if (!isSuccess(outcome.status)) return false;
	let echoed;
	try {
		echoed = JSON.parse(outcome.body)?.challenge;
	} catch {
		return false;
	}
	return typeof echoed === "string" && timingSafeEqualString(echoed, challenge);
}
function verificationError(reason) {
	return new EventsError("callbackEndpointError", `Webhook endpoint verification failed: ${reason}`, { reason });
}
function untilAborted(promise, signal) {
	if (signal === void 0) return promise;
	return new Promise((resolve, reject) => {
		const abort = () => reject(signal.reason);
		if (signal.aborted) abort();
		signal.addEventListener("abort", abort, { once: true });
		promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
	});
}
function abortQuietly(controller, reason) {
	try {
		controller?.abort(reason);
	} catch {}
}
function recoveryDue(last, now) {
	return last === void 0 || now < last || now - last >= RECOVER_EVERY_MS;
}
function verificationLimit(retryAfterMs) {
	return new EventsError("resourceExhausted", "Too many webhook endpoint verifications", {
		limit: "verification",
		retryAfterMs
	});
}
var WebhookEngine = class {
	#sender;
	#store;
	#trustedOrigins;
	#onerror;
	#watches;
	#now;
	#retryDelaysMs;
	#retryQueue;
	#onchange;
	#tracked = /* @__PURE__ */ new Map();
	#handOffs = /* @__PURE__ */ new Set();
	#fallbacks = /* @__PURE__ */ new Map();
	#controls = /* @__PURE__ */ new Set();
	#verified = /* @__PURE__ */ new Map();
	#verifiedKeyOf = /* @__PURE__ */ new Map();
	#handshakes = /* @__PURE__ */ new Map();
	#failed = /* @__PURE__ */ new Map();
	#hosts = /* @__PURE__ */ new Map();
	#hostFailures = /* @__PURE__ */ new Map();
	#principalHeld = /* @__PURE__ */ new Map();
	#principalFailures = /* @__PURE__ */ new Map();
	#lifetime = /* @__PURE__ */ new Set();
	#verifying = /* @__PURE__ */ new Set();
	#startedAt;
	#recoveredAt;
	#strandedAfterMs = STRANDED_AFTER_MS;
	constructor(options) {
		this.#sender = options.sender;
		this.#store = options.store;
		this.#trustedOrigins = options.trustedOrigins;
		this.#onerror = options.onerror;
		this.#watches = options.watches ?? (() => false);
		this.#now = options.now ?? (() => Date.now());
		this.#retryDelaysMs = Object.freeze([...options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS]);
		this.#retryQueue = options.retryQueue;
		this.#onchange = options.onchange ?? (() => {});
		this.#startedAt = this.#now() || void 0;
	}
	get size() {
		return this.#tracked.size;
	}
	get remembered() {
		return {
			failed: this.#failed.size,
			hosts: this.#hosts.size,
			hostFailures: this.#hostFailures.size,
			principalsHeld: this.#principalHeld.size,
			principalFailures: this.#principalFailures.size
		};
	}
	get fallbackSubscriptions() {
		return this.#fallbacks.size;
	}
	get windowMinutes() {
		let minutes = 0;
		for (const tracked of this.#tracked.values()) minutes += tracked.window.length;
		return minutes;
	}
	get busy() {
		this.#recover();
		if (this.#controls.size > 0 || this.#handOffs.size > 0) return true;
		for (const tracked of this.#tracked.values()) if (tracked.running + tracked.waiting.length + tracked.retrying > 0) return true;
		return false;
	}
	async verify(principal, url, secret, subscriptionId, signal) {
		this.#use();
		const key = `${principal}\u0000${url}`;
		if (!this.#verified.has(key)) await this.#verifyPair(principal, key, url, secret, subscriptionId, signal);
		let covered = this.#verified.get(key);
		if (covered === void 0) {
			covered = /* @__PURE__ */ new Set();
			this.#verified.set(key, covered);
		}
		covered.add(subscriptionId);
		this.#verifiedKeyOf.set(subscriptionId, key);
	}
	track(id, startCursor) {
		this.#use();
		this.#drop(id);
		this.#start(id, startCursor);
	}
	deliver(record, occurrence, position, seed) {
		this.#use();
		const tracked = this.#trackedFor(record, seed);
		tracked.advanceTo = void 0;
		const message = {
			webhookId: generateWebhookId(),
			occurrence,
			position,
			attempts: 0,
			place: "waiting"
		};
		tracked.pending.push(message);
		this.#queue(tracked, message, record);
	}
	markGap(record, seed) {
		this.#use();
		this.#mark(this.#trackedFor(record, seed));
	}
	sendControl(record, body) {
		this.#use();
		return new Promise((resolve) => this.#queueControl(record, body.type, () => body, false, resolve));
	}
	sendGap(record, seed) {
		this.#use();
		const tracked = this.#trackedFor(record, seed);
		this.#mark(tracked);
		this.#signalGap(tracked, record);
	}
	redeliver(redelivery) {
		this.#use();
		return this.#redeliver(redelivery);
	}
	watermark(id) {
		this.#use();
		return this.#tracked.get(id)?.watermark;
	}
	answerGap(id, cursor) {
		this.#use();
		const tracked = this.#tracked.get(id);
		if (tracked === void 0 || tracked.told === tracked.marked) return false;
		const { answered, watermark } = tracked;
		if (watermark === null || answered?.proves === true && cursor === answered.cursor) {
			this.#told(tracked, tracked.marked);
			return false;
		}
		tracked.answered = {
			cursor: watermark,
			proves: cursor !== watermark
		};
		return true;
	}
	gapAnswered(id) {
		this.#use();
		const tracked = this.#tracked.get(id);
		if (tracked !== void 0) this.#told(tracked, tracked.marked);
	}
	restartTold(id) {
		this.#use();
		const tracked = this.#tracked.get(id);
		return tracked?.restart !== void 0 && tracked.told >= tracked.restart;
	}
	advance(id, position) {
		this.#use();
		const tracked = this.#tracked.get(id);
		if (tracked === void 0) return;
		if (tracked.pending.length === 0) tracked.watermark = position;
		else tracked.advanceTo = { position };
	}
	whenIdle(id, listener) {
		this.#use();
		const tracked = this.#tracked.get(id);
		if (tracked === void 0 || tracked.pending.length === 0) listener();
		else tracked.drained.push(listener);
	}
	status(id) {
		this.#use();
		const tracked = this.#tracked.get(id);
		if (tracked === void 0) return void 0;
		const { active, lastDeliveryAt, lastError, failedSince } = tracked;
		return failedSince === void 0 ? {
			active,
			lastDeliveryAt,
			lastError
		} : {
			active,
			lastDeliveryAt,
			lastError,
			failedSince
		};
	}
	resume(id) {
		this.#use();
		const tracked = this.#tracked.get(id);
		if (tracked !== void 0 && !tracked.active) this.#resume(tracked);
	}
	#resume(tracked) {
		tracked.active = true;
		tracked.suspendedExpiresAt = void 0;
		tracked.window = [];
		const parked = new Set(tracked.parked);
		tracked.parked = [];
		const resumed = tracked.pending.filter((message) => parked.has(message));
		for (const message of resumed) message.place = "waiting";
		tracked.waiting = [...resumed, ...tracked.waiting];
		this.#fill(tracked);
	}
	forget(id) {
		this.#use();
		this.#drop(id);
		for (const control of this.#controls) if (control.record.id === id) this.#stopControl(control);
		const key = this.#verifiedKeyOf.get(id);
		if (key === void 0) return;
		this.#verifiedKeyOf.delete(id);
		const covered = this.#verified.get(key);
		if (covered === void 0) return;
		covered.delete(id);
		if (covered.size === 0) this.#verified.delete(key);
	}
	strandAfter(ms) {
		this.#strandedAfterMs = ms;
	}
	clear() {
		for (const id of this.#tracked.keys()) this.#drop(id);
		for (const control of this.#controls) this.#stopControl(control);
		for (const handOff of this.#handOffs) clearTimeout(handOff.timer);
		this.#handOffs.clear();
		for (const fallbacks of this.#fallbacks.values()) clearTimeout(fallbacks.report);
		this.#fallbacks.clear();
		this.#verified.clear();
		this.#verifiedKeyOf.clear();
		this.#handshakes.clear();
		this.#failed.clear();
		for (const host of this.#hosts.values()) for (const waiter of host.waiting.splice(0)) waiter.reject(verificationLimit(QUEUE_FULL_RETRY_MS));
		this.#hosts.clear();
		this.#hostFailures.clear();
		this.#principalHeld.clear();
		this.#principalFailures.clear();
		this.#verifying.clear();
		for (const controller of this.#lifetime) abortQuietly(controller);
		this.#lifetime = /* @__PURE__ */ new Set();
		this.#startedAt = this.#now() || void 0;
		this.#recoveredAt = void 0;
		this.#notify();
	}
	#use() {
		this.#startTime();
		this.#recover();
	}
	#startTime() {
		return this.#startedAt ??= this.#now();
	}
	#recover() {
		const now = this.#now();
		if (!recoveryDue(this.#recoveredAt, now)) return;
		this.#recoveredAt = now;
		for (const tracked of this.#tracked.values()) {
			if (tracked.running + tracked.retrying === 0) continue;
			const messages = [...tracked.pending];
			for (const message of messages) {
				if (!this.#isCurrent(tracked)) break;
				const { attempt } = message;
				if (message.place === "running" && attempt !== void 0 && now - attempt.startedAt > this.#strandedAfterMs) {
					const { sent } = attempt;
					abortQuietly(attempt.controller);
					if (sent === void 0) {
						this.#retry(tracked, message);
						continue;
					}
					this.#observe(tracked, { error: "timeout" });
					if (!tracked.active) tracked.suspendedExpiresAt ??= sent.record.expiresAt;
					this.#retry(tracked, message, sent);
				} else if (message.place === "retrying" && now - message.dueAt > OVERDUE_MS) {
					clearTimeout(message.retry);
					this.#retryDue(tracked, message);
				}
			}
		}
		for (const control of this.#controls) if (control.sentAt !== void 0 && now - control.sentAt > this.#strandedAfterMs) {
			abortQuietly(control.controller);
			control.controller = void 0;
			control.last = { error: "timeout" };
			this.#retryControl(control);
		} else if (control.dueAt !== void 0 && now - control.dueAt > OVERDUE_MS) {
			clearTimeout(control.retry);
			this.#sendControl(control);
		}
		for (const fallbacks of this.#fallbacks.values()) {
			const waiting = [...fallbacks.waiting];
			for (const handOff of waiting) {
				if (now - handOff.dueAt <= OVERDUE_MS) continue;
				clearTimeout(handOff.timer);
				this.#redeliverNow(fallbacks, handOff);
			}
		}
		for (const handOff of this.#handOffs) {
			const { call, startedAt, redelivery } = handOff;
			if (call !== void 0 && now - call.startedAt > this.#strandedAfterMs) {
				this.#endHandOff(handOff);
				const error = /* @__PURE__ */ new Error(`webhook subscription ${redelivery.subscriptionId}: the webhookRetryQueue call for event ${eventIdOf(redelivery.body)} did not settle within ${this.#strandedAfterMs} ms`);
				if (!call.own) {
					this.#onerror(error);
					this.#redeliverLater(redelivery);
				}
				call.giveUp(error);
			} else if (startedAt !== void 0 && now - startedAt > this.#strandedAfterMs) {
				abortQuietly(handOff.controller);
				if (handOff.controller !== void 0) this.#lifetime.delete(handOff.controller);
				this.#endHandOff(handOff);
				this.#redeliverAgain(redelivery);
			}
		}
		for (const verifying of this.#verifying) if (now - verifying.startedAt > this.#strandedAfterMs) verifying.giveUp();
	}
	#notify() {
		this.#onchange();
	}
	async #verifyPair(principal, key, url, secret, subscriptionId, signal) {
		const handshake = this.#handshakes.get(key) ?? this.#startHandshake(principal, key, url, secret, subscriptionId);
		handshake.callers += 1;
		let cancelled;
		try {
			await new Promise((resolve, reject) => {
				handshake.done.then(resolve, reject);
				if (signal === void 0) return;
				const leave = () => {
					cancelled = { reason: signal.reason };
					reject(signal.reason);
				};
				if (signal.aborted) leave();
				else signal.addEventListener("abort", leave, { once: true });
			});
		} finally {
			handshake.callers -= 1;
			if (handshake.callers === 0 && cancelled !== void 0) {
				handshake.abandoned = cancelled;
				handshake.leave?.();
			}
		}
	}
	#startHandshake(principal, key, url, secret, subscriptionId) {
		let settle;
		const done = new Promise((resolve, reject) => settle = {
			resolve,
			reject
		});
		const handshake = {
			done,
			fail: settle.reject,
			callers: 0
		};
		const forget = () => {
			if (this.#handshakes.get(key) === handshake) this.#handshakes.delete(key);
		};
		done.then(forget, forget);
		this.#handshakes.set(key, handshake);
		this.#handshake(principal, key, url, secret, subscriptionId, handshake).then(settle.resolve, settle.reject);
		return handshake;
	}
	async #handshake(principal, key, url, secret, subscriptionId, handshake) {
		const failed = this.#failed.get(key);
		if (failed !== void 0 && this.#now() < failed.until) throw verificationError(failed.reason);
		this.#failed.delete(key);
		const hostKey = hostKeyOf(principal, url);
		const host = await this.#claimHost(principal, hostKey, url, handshake);
		const lifetime = this.#lifetime;
		const controller = new AbortController();
		lifetime.add(controller);
		let ended = false;
		const end = (reason$1) => {
			if (ended) return false;
			ended = true;
			this.#verifying.delete(verifying);
			lifetime.delete(controller);
			if (reason$1 !== void 0 && lifetime === this.#lifetime) {
				const now = this.#now();
				remember(this.#failed, key, {
					reason: reason$1,
					until: now + FAILED_VERIFICATION_MS
				}, (held) => held.until <= this.#now());
				noteFailure(this.#hostFailures, hostKey, now);
				noteFailure(this.#principalFailures, principal, now);
			}
			this.#releaseHost(host);
			this.#hold(principal, -1);
			return true;
		};
		const verifying = {
			startedAt: this.#now(),
			giveUp: () => {
				abortQuietly(controller);
				if (end("timeout")) handshake.fail(verificationError("timeout"));
			}
		};
		this.#verifying.add(verifying);
		let reason;
		let answered = false;
		try {
			const challenge = challengeNonce();
			const body = JSON.stringify({
				type: "verification",
				challenge
			});
			const outcome = await this.#post(url, subscriptionId, [secret], generateWebhookId("verification"), body, controller.signal).catch((error) => {
				if (!ended) this.#onerror(toError(error));
				return { error: "connection_refused" };
			});
			if ("error" in outcome) reason = outcome.error;
			else if (!echoes(outcome, challenge)) reason = "challenge_failed";
		} finally {
			answered = end(reason);
		}
		if (answered && reason !== void 0) throw verificationError(reason);
	}
	async #claimHost(principal, hostKey, url, handshake) {
		const name = new URL(url).hostname.toLowerCase();
		const host = this.#hosts.get(name) ?? {
			holder: void 0,
			waiting: [],
			sent: []
		};
		const windowStart = this.#now() - VERIFICATION_WINDOW_MS;
		remember(this.#hosts, name, host, (held) => held.holder === void 0 && (held.sent.at(-1) ?? windowStart) <= windowStart);
		const refused = this.#failuresRetry(principal, hostKey);
		if (refused !== void 0) throw verificationLimit(refused);
		if ((this.#principalHeld.get(principal) ?? 0) >= PRINCIPAL_VERIFICATIONS_AT_ONCE) throw verificationLimit(QUEUE_FULL_RETRY_MS);
		if (host.holder !== void 0 && host.waiting.length >= VERIFICATIONS_PER_WINDOW) throw verificationLimit(QUEUE_FULL_RETRY_MS);
		this.#hold(principal, 1);
		try {
			if (host.holder === void 0) host.holder = principal;
			else {
				await this.#waitTurn(host, principal, handshake);
				if (handshake.abandoned !== void 0) {
					this.#releaseHost(host);
					throw handshake.abandoned.reason;
				}
			}
			const now = this.#now();
			const start = now - VERIFICATION_WINDOW_MS;
			const sent = since(host.sent, start);
			const retryAfterMs = sent.length >= VERIFICATIONS_PER_WINDOW ? sent[0] - start : this.#failuresRetry(principal, hostKey);
			if (retryAfterMs !== void 0) {
				this.#releaseHost(host);
				throw verificationLimit(retryAfterMs);
			}
			sent.push(now);
			return host;
		} catch (error) {
			this.#hold(principal, -1);
			throw error;
		}
	}
	#failuresRetry(principal, hostKey) {
		const start = this.#now() - VERIFICATION_WINDOW_MS;
		const atHost = untilBelow(since(this.#hostFailures.get(hostKey) ?? [], start), PRINCIPAL_FAILURES_PER_WINDOW, start);
		const anywhere = untilBelow(since(this.#principalFailures.get(principal) ?? [], start), PRINCIPAL_FAILURES_ANYWHERE, start);
		if (atHost === void 0 || anywhere === void 0) return atHost ?? anywhere;
		return Math.max(atHost, anywhere);
	}
	#hold(principal, change) {
		const held = (this.#principalHeld.get(principal) ?? 0) + change;
		if (held > 0) this.#principalHeld.set(principal, held);
		else this.#principalHeld.delete(principal);
	}
	#waitTurn(host, principal, handshake) {
		return new Promise((resolve, reject) => {
			const waiter = {
				principal,
				resolve: () => {
					handshake.leave = void 0;
					resolve();
				},
				reject: (error) => {
					handshake.leave = void 0;
					reject(error);
				}
			};
			handshake.leave = () => {
				const index = host.waiting.indexOf(waiter);
				if (index !== -1) host.waiting.splice(index, 1);
				waiter.reject(handshake.abandoned.reason);
			};
			host.waiting.push(waiter);
		});
	}
	#releaseHost(host) {
		const next = host.waiting.shift();
		host.holder = next?.principal;
		next?.resolve();
	}
	#start(id, watermark) {
		const tracked = {
			id,
			watermark,
			pending: [],
			running: 0,
			waiting: [],
			retrying: 0,
			parked: [],
			active: true,
			abandoned: 0,
			lastDeliveryAt: null,
			lastError: null,
			window: [],
			marked: 0,
			told: 0,
			signalling: false,
			idle: [],
			drained: []
		};
		this.#tracked.set(id, tracked);
		return tracked;
	}
	#trackedFor(record, seed) {
		const watched = this.#watches(record.id);
		let tracked = this.#tracked.get(record.id);
		if (!watched && tracked?.createdAt !== void 0 && tracked.createdAt !== record.createdAt) {
			this.#drop(record.id);
			tracked = void 0;
		}
		if (tracked !== void 0) return tracked;
		tracked = this.#start(record.id, seed);
		if (!watched) {
			tracked.createdAt = record.createdAt;
			this.#sweepAt(tracked, record);
			if (record.createdAt < this.#startTime()) {
				this.#mark(tracked);
				tracked.restart = tracked.marked;
			}
		}
		return tracked;
	}
	#mark(tracked) {
		tracked.marked += 1;
		tracked.answered = void 0;
	}
	#told(tracked, through) {
		tracked.told = Math.max(tracked.told, through);
		if (tracked.told === tracked.marked) tracked.answered = void 0;
	}
	#drop(id) {
		const tracked = this.#tracked.get(id);
		if (tracked === void 0) return;
		this.#tracked.delete(id);
		for (const message of tracked.pending) {
			clearTimeout(message.retry);
			abortQuietly(message.attempt?.controller);
		}
		clearTimeout(tracked.report);
		clearTimeout(tracked.sweep);
		for (const attempt of tracked.idle.splice(0)) queueMicrotask(attempt);
		for (const listener of tracked.drained.splice(0)) queueMicrotask(listener);
		this.#notify();
	}
	#sweepAt(tracked, record) {
		const delay = Math.min(Math.max(record.expiresAt - this.#now(), 0), MAX_TIMER_DELAY_MS$2);
		tracked.sweep = unref$2(setTimeout(() => void this.#sweep(tracked), delay));
	}
	async #sweep(tracked) {
		tracked.sweep = void 0;
		let record;
		try {
			record = await this.#store.get(tracked.id);
		} catch (error) {
			if (!this.#isCurrent(tracked)) return;
			this.#onerror(toError(error));
			tracked.sweep = unref$2(setTimeout(() => void this.#sweep(tracked), SWEEP_RETRY_MS));
			return;
		}
		if (!this.#isCurrent(tracked) || this.#watches(tracked.id)) return;
		if (record === void 0 || record.expiresAt <= this.#now() || record.createdAt !== tracked.createdAt) this.forget(tracked.id);
		else this.#sweepAt(tracked, record);
	}
	#isCurrent(tracked) {
		return this.#tracked.get(tracked.id) === tracked;
	}
	#owns(tracked, message, attempt) {
		return this.#isCurrent(tracked) && message.attempt === attempt;
	}
	#queue(tracked, message, record) {
		if (tracked.running < MAX_IN_FLIGHT_PER_SUBSCRIPTION) {
			this.#begin(tracked, message, record);
			return;
		}
		message.place = "waiting";
		tracked.waiting.push(message);
		this.#cap(tracked.id);
	}
	#begin(tracked, message, record) {
		message.place = "running";
		const attempt = { startedAt: this.#now() };
		message.attempt = attempt;
		tracked.running += 1;
		this.#attempt(tracked, message, attempt, record);
	}
	#fill(tracked) {
		while (tracked.running < MAX_IN_FLIGHT_PER_SUBSCRIPTION) {
			const next = tracked.waiting.shift();
			if (next === void 0) return;
			this.#begin(tracked, next);
		}
	}
	#release(tracked, message, place) {
		const held = message.place === "running";
		message.place = place;
		message.attempt = void 0;
		this.#notify();
		if (!held) return;
		tracked.running -= 1;
		this.#fill(tracked);
		if (tracked.running === 0) for (const attempt of tracked.idle.splice(0)) attempt();
	}
	#cap(id) {
		const tracked = this.#tracked.get(id);
		const fallbacks = this.#fallbacks.get(id);
		if ((tracked === void 0 ? 0 : tracked.waiting.length + tracked.retrying + tracked.parked.length) + (fallbacks?.waiting.length ?? 0) <= MAX_HELD_MESSAGES) return;
		const fallback = fallbacks?.waiting.shift();
		if (fallbacks !== void 0 && fallback !== void 0) {
			clearTimeout(fallback.timer);
			this.#endHandOff(fallback);
			this.#report(fallbacks, eventIdOf(fallback.redelivery.body), PAST_THE_CAP);
			this.#forgetFallbacks(id);
			return;
		}
		const held = tracked;
		const oldest = held.pending.find((message) => message.place === "waiting" || message.place === "retrying" || message.place === "parked");
		if (oldest.place === "retrying") {
			clearTimeout(oldest.retry);
			held.retrying -= 1;
		} else {
			const place = oldest.place === "waiting" ? held.waiting : held.parked;
			place.splice(place.indexOf(oldest), 1);
		}
		this.#abandon(held, oldest, PAST_THE_CAP);
	}
	#abandon(tracked, message, reason) {
		this.#settle(tracked, message);
		this.#mark(tracked);
		this.#report(tracked, message.occurrence.eventId, reason);
	}
	#report(reports, eventId, reason) {
		const now = this.#now();
		if (reports.report === void 0 && (reports.reportedAt === void 0 || now - reports.reportedAt >= ABANDON_REPORT_INTERVAL_MS)) {
			reports.reportedAt = now;
			this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${reports.id}: abandoned event ${eventId} ${reason}`));
			return;
		}
		reports.abandoned += 1;
		reports.lastAbandoned = eventId;
		reports.report ??= unref$2(setTimeout(() => this.#reportAbandoned(reports), reports.reportedAt + ABANDON_REPORT_INTERVAL_MS - now));
	}
	#reportAbandoned(reports) {
		const { abandoned, lastAbandoned } = reports;
		reports.report = void 0;
		reports.reportedAt = this.#now();
		reports.abandoned = 0;
		this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${reports.id}: abandoned ${abandoned} more ${abandoned === 1 ? "event" : "events"} since the last report, the latest ${lastAbandoned}`));
		this.#forgetFallbacks(reports.id);
	}
	#attempt(tracked, message, attempt, record) {
		this.#try(tracked, message, attempt, record).catch((error) => {
			if (!this.#owns(tracked, message, attempt)) return;
			this.#onerror(toError(error));
			this.#retry(tracked, message);
		});
	}
	async #try(tracked, message, attempt, supplied) {
		message.attempts += 1;
		const record = (supplied !== void 0 && supplied.expiresAt > this.#now() ? supplied : void 0) ?? await this.#store.get(tracked.id);
		if (!this.#owns(tracked, message, attempt)) return;
		if (record === void 0 || record.expiresAt <= this.#now()) {
			this.forget(tracked.id);
			return;
		}
		if (!tracked.active && record.expiresAt > (tracked.suspendedExpiresAt ??= record.expiresAt)) this.#resume(tracked);
		if (!tracked.active) {
			message.attempts -= 1;
			this.#park(tracked, message);
			return;
		}
		const cursor = tracked.pending[0] === message ? message.position : tracked.watermark;
		const body = JSON.stringify({
			...message.occurrence,
			cursor
		});
		if (byteLength(body) > MAX_BODY_BYTES) {
			this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${tracked.id}: abandoned event ${message.occurrence.eventId}, whose body is over ${MAX_BODY_BYTES} bytes`));
			this.#settle(tracked, message);
			this.#mark(tracked);
			return;
		}
		const sent = {
			record,
			body
		};
		attempt.sent = sent;
		attempt.controller = new AbortController();
		const outcome = await this.#post(record.url, record.id, this.#secretsOf(record), message.webhookId, body, attempt.controller.signal).catch((error) => {
			if (this.#owns(tracked, message, attempt)) this.#onerror(toError(error));
			return { error: "connection_refused" };
		});
		if (!this.#owns(tracked, message, attempt)) return;
		const retry = this.#observe(tracked, outcome);
		if (!tracked.active) tracked.suspendedExpiresAt ??= record.expiresAt;
		if (retry) {
			this.#retry(tracked, message, sent);
			return;
		}
		this.#settle(tracked, message);
		const status = "status" in outcome ? outcome.status : void 0;
		if (status === 413) this.#mark(tracked);
		else if (status !== void 0 && isSuccess(status)) this.#signalGap(tracked, record);
	}
	#signalGap(tracked, record) {
		if (tracked.told === tracked.marked || tracked.signalling) return;
		if (tracked.watermark === null) {
			this.#told(tracked, tracked.marked);
			return;
		}
		const fallback = tracked.watermark;
		let covered = tracked.marked;
		const body = () => {
			covered = tracked.marked;
			return {
				type: "gap",
				cursor: this.#tracked.get(record.id)?.watermark ?? fallback
			};
		};
		tracked.signalling = true;
		this.#queueControl(record, "gap", body, true, (outcome) => {
			if (!this.#isCurrent(tracked)) return;
			tracked.signalling = false;
			if (outcome !== void 0 && "status" in outcome && isSuccess(outcome.status)) this.#told(tracked, covered);
		});
	}
	#retry(tracked, message, sent) {
		const delay = this.#retryDelaysMs[message.attempts - 1];
		if (delay === void 0) {
			this.#abandon(tracked, message, `after ${message.attempts} failed attempts`);
			return;
		}
		if (sent !== void 0 && this.#retryQueue !== void 0 && message.position === null && tracked.watermark === null && tracked.active) {
			this.#settle(tracked, message);
			const { record, body } = sent;
			const { webhookId, attempts } = message;
			this.#handOff({
				subscriptionId: record.id,
				createdAt: record.createdAt,
				webhookId,
				body,
				attempts,
				delayMs: delay
			}, false);
			return;
		}
		tracked.retrying += 1;
		message.dueAt = this.#now() + delay;
		message.retry = unref$2(setTimeout(() => this.#retryDue(tracked, message), delay));
		this.#release(tracked, message, "retrying");
		this.#cap(tracked.id);
	}
	#retryDue(tracked, message) {
		tracked.retrying -= 1;
		this.#queue(tracked, message);
	}
	async #handOff(redelivery, own) {
		const queue = this.#retryQueue;
		if (queue === void 0) {
			this.#redeliverLater(redelivery);
			return;
		}
		let giveUp;
		const gaveUp = new Promise((_resolve, reject) => giveUp = reject);
		const handOff = {
			redelivery,
			call: {
				startedAt: this.#now(),
				own,
				giveUp
			}
		};
		this.#handOffs.add(handOff);
		try {
			await Promise.race([queue(redelivery), gaveUp]);
		} catch (error) {
			if (own) throw error;
			if (!this.#handOffs.has(handOff)) return;
			this.#onerror(toError(error));
			this.#redeliverLater(redelivery);
		} finally {
			this.#endHandOff(handOff);
		}
	}
	#redeliverLater(redelivery) {
		const id = redelivery.subscriptionId;
		const fallbacks = this.#fallbacks.get(id) ?? {
			id,
			abandoned: 0,
			waiting: []
		};
		this.#fallbacks.set(id, fallbacks);
		const handOff = {
			redelivery,
			dueAt: this.#now() + redelivery.delayMs
		};
		this.#handOffs.add(handOff);
		fallbacks.waiting.push(handOff);
		handOff.timer = unref$2(setTimeout(() => this.#redeliverNow(fallbacks, handOff), redelivery.delayMs));
		this.#cap(id);
	}
	#redeliverNow(fallbacks, handOff) {
		fallbacks.waiting.splice(fallbacks.waiting.indexOf(handOff), 1);
		this.#forgetFallbacks(fallbacks.id);
		handOff.startedAt = this.#now();
		this.#redeliver(handOff.redelivery, handOff).catch((error) => {
			if (this.#handOffs.has(handOff)) this.#onerror(toError(error));
		}).finally(() => this.#endHandOff(handOff));
	}
	#endHandOff(handOff) {
		if (this.#handOffs.delete(handOff)) this.#notify();
	}
	#forgetFallbacks(id) {
		const fallbacks = this.#fallbacks.get(id);
		if (fallbacks?.waiting.length === 0 && fallbacks.report === void 0) this.#fallbacks.delete(id);
	}
	async #redeliver(redelivery, handOff) {
		const { subscriptionId, createdAt, webhookId, body } = redelivery;
		const lifetime = this.#lifetime;
		const wanted = () => lifetime === this.#lifetime && (handOff === void 0 || this.#handOffs.has(handOff));
		const record = await this.#store.get(subscriptionId);
		if (!wanted() || record === void 0 || record.expiresAt <= this.#now() || record.createdAt !== createdAt) return;
		const controller = new AbortController();
		lifetime.add(controller);
		if (handOff !== void 0) handOff.controller = controller;
		const outcome = await this.#post(record.url, record.id, this.#secretsOf(record), webhookId, body, controller.signal).catch((error) => {
			if (wanted()) this.#onerror(toError(error));
			return { error: "connection_refused" };
		}).finally(() => lifetime.delete(controller));
		if (!wanted()) return;
		if (handOff !== void 0) this.#endHandOff(handOff);
		if (!isRetryable(outcome)) {
			if ("status" in outcome && outcome.status === 413) this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${subscriptionId}: abandoned event ${eventIdOf(body)}, which the receiver refused as too large (413)`));
			return;
		}
		await this.#redeliverAgain(redelivery, handOff === void 0);
	}
	async #redeliverAgain(redelivery, own = false) {
		const { subscriptionId, createdAt, webhookId, body, attempts } = redelivery;
		const delayMs = this.#retryDelaysMs[attempts];
		if (delayMs === void 0) {
			this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${subscriptionId}: abandoned event ${eventIdOf(body)} after ${attempts + 1} failed attempts`));
			return;
		}
		await this.#handOff({
			subscriptionId,
			createdAt,
			webhookId,
			body,
			attempts: attempts + 1,
			delayMs
		}, own);
	}
	#park(tracked, message) {
		this.#release(tracked, message, "parked");
		tracked.parked.push(message);
		this.#cap(tracked.id);
	}
	#settle(tracked, message) {
		let head = tracked.pending[0];
		while (head === message || head?.place === "done") {
			tracked.pending.shift();
			tracked.watermark = head.position;
			head = tracked.pending[0];
		}
		if (tracked.pending.length === 0 && tracked.advanceTo !== void 0) {
			tracked.watermark = tracked.advanceTo.position;
			tracked.advanceTo = void 0;
		}
		this.#release(tracked, message, "done");
		if (tracked.pending.length === 0) for (const listener of tracked.drained.splice(0)) listener();
	}
	#observe(tracked, outcome) {
		const now = this.#now();
		if ("error" in outcome) tracked.lastError = outcome.error;
		else if (isSuccess(outcome.status)) {
			tracked.lastDeliveryAt = new Date(now).toISOString();
			tracked.lastError = null;
			tracked.failedSince = void 0;
			this.#count(tracked, now, false);
			return false;
		} else {
			tracked.lastError = outcome.status >= 500 ? "http_5xx" : "http_4xx";
			if (FINAL_STATUSES.has(outcome.status)) return false;
		}
		tracked.failedSince ??= new Date(now).toISOString();
		this.#count(tracked, now, true);
		return true;
	}
	#count(tracked, now, failed) {
		const minute = Math.floor(now / MINUTE_MS);
		let current = tracked.window.at(-1);
		if (current === void 0 || minute > current.minute) {
			current = {
				minute,
				attempts: 0,
				failures: 0
			};
			tracked.window.push(current);
		}
		current.attempts += 1;
		if (failed) current.failures += 1;
		while (tracked.window[0].minute <= current.minute - SUSPENSION_WINDOW_MINUTES) tracked.window.shift();
		if (!failed) return;
		let attempts = 0;
		let failures = 0;
		for (const counted of tracked.window) {
			attempts += counted.attempts;
			failures += counted.failures;
		}
		if (attempts >= SUSPENSION_MIN_ATTEMPTS && failures * 100 > SUSPENSION_FAILURE_PERCENT * attempts) tracked.active = false;
	}
	#queueControl(record, type, body, idleOnly, ended) {
		const control = {
			record,
			webhookId: generateWebhookId(type),
			body,
			idleOnly,
			attempts: 0,
			ended
		};
		this.#controls.add(control);
		this.#sendControl(control);
	}
	#sendControl(control) {
		control.dueAt = void 0;
		const { record } = control;
		const tracked = control.idleOnly ? this.#tracked.get(record.id) : void 0;
		if (tracked !== void 0 && tracked.running > 0) {
			tracked.idle.push(() => {
				if (this.#controls.has(control)) this.#sendControl(control);
			});
			return;
		}
		const body = control.body();
		const text = this.#serialised(control, body);
		if (text === void 0) {
			this.#endControl(control);
			return;
		}
		if (byteLength(text) > MAX_BODY_BYTES) {
			this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${record.id}: did not send a ${body.type} body over ${MAX_BODY_BYTES} bytes`));
			this.#endControl(control);
			return;
		}
		control.attempts += 1;
		const controller = new AbortController();
		control.controller = controller;
		control.sentAt = this.#now();
		const ignored = () => !this.#controls.has(control) || control.controller !== controller;
		this.#post(record.url, record.id, this.#secretsOf(record), control.webhookId, text, controller.signal).then((outcome) => {
			if (ignored()) return;
			control.last = outcome;
			if (isRetryable(outcome)) this.#retryControl(control);
			else this.#endControl(control);
		}, (error) => {
			if (ignored()) return;
			this.#onerror(toError(error));
			this.#retryControl(control);
		});
	}
	#serialised(control, body) {
		try {
			return JSON.stringify(body);
		} catch (error) {
			const reason = error instanceof Error ? error.message : String(error);
			const id = control.record.id;
			if (body.type !== "terminated") {
				this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${id}: did not send a ${body.type} body that cannot be serialised to JSON: ${reason}`));
				return;
			}
			this.#onerror(/* @__PURE__ */ new Error(`webhook subscription ${id}: sent its terminated body without error data that cannot be serialised to JSON: ${reason}`));
			const { code, message } = body.error;
			const stripped = {
				type: "terminated",
				error: {
					code,
					message
				}
			};
			control.body = () => stripped;
			return JSON.stringify(stripped);
		}
	}
	#retryControl(control) {
		control.sentAt = void 0;
		const delay = this.#retryDelaysMs[control.attempts - 1];
		if (delay === void 0) {
			this.#endControl(control);
			return;
		}
		control.dueAt = this.#now() + delay;
		control.retry = unref$2(setTimeout(() => this.#sendControl(control), delay));
	}
	#stopControl(control) {
		abortQuietly(control.controller);
		this.#endControl(control);
	}
	#endControl(control) {
		if (!this.#controls.delete(control)) return;
		clearTimeout(control.retry);
		control.ended(control.last);
		this.#notify();
	}
	#secretsOf(record) {
		const previous = record.previousSecret;
		return previous !== void 0 && this.#now() < previous.expiresAt ? [record.secret, previous.secret] : [record.secret];
	}
	async #post(url, subscriptionId, secrets, webhookId, body, signal) {
		const timestamp = Math.floor(this.#now() / 1e3);
		const signature = await signWebhook(secrets.map((secret) => signingKey(secret)), webhookId, timestamp, body);
		const headers = {
			"Content-Type": "application/json",
			"webhook-id": webhookId,
			"webhook-timestamp": String(timestamp),
			"webhook-signature": signature,
			[_modelcontextprotocol_core_ext_events.WEBHOOK_SUBSCRIPTION_ID_HEADER]: subscriptionId
		};
		return this.#sender({
			url,
			headers,
			body,
			trusted: this.#trustedOrigins.has(new URL(url).origin),
			signal
		});
	}
};

//#endregion
//#region src/ext/events/poll.ts
const DEFAULT_MAX_EVENTS = 100;
const MAX_POLL_EVENTS = 1e3;
const UNTIMED_REPORT_INTERVAL_MS = 6e4;
function serialisable(entry, occurrence, report) {
	try {
		JSON.stringify(occurrence);
		return occurrence;
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		report(new Error(`event '${entry.name}': dropped an event that cannot be serialised to JSON: ${reason}`, { cause: error }));
		return;
	}
}
async function toOccurrence(entry, input, report) {
	const parsed = await entry.parsePayload(input.data);
	if (!parsed.ok) {
		report(/* @__PURE__ */ new Error(`event '${entry.name}': dropped an event whose data does not match payloadSchema: ${parsed.error}`));
		return;
	}
	return serialisable(entry, {
		eventId: input.eventId ?? globalThis.crypto.randomUUID(),
		name: entry.name,
		timestamp: input.timestamp ?? (/* @__PURE__ */ new Date()).toISOString(),
		data: parsed.data,
		...input._meta === void 0 ? {} : { _meta: input._meta }
	}, report);
}
function reportUntimed(entry, report) {
	const now = Date.now();
	const { untimed } = entry;
	if (untimed.reportedAt !== void 0 && now - untimed.reportedAt < UNTIMED_REPORT_INTERVAL_MS) return;
	untimed.reportedAt = now;
	report(/* @__PURE__ */ new Error(`event '${entry.name}': check returned an event without a timestamp, so maxAgeMs cannot skip it; it is delivered`));
}
async function checkedEvents(entry, result, maxAgeMs, report) {
	const floor = maxAgeMs === void 0 || result.cursor === null ? void 0 : Date.now() - maxAgeMs;
	let truncated = result.truncated === true;
	const events = [];
	for (const input of result.events) {
		if (typeof input.eventId !== "string" || input.eventId === "") {
			report(/* @__PURE__ */ new Error(`event '${entry.name}': dropped an event from check without an eventId`));
			continue;
		}
		const occurrence = await toOccurrence(entry, input, report);
		if (occurrence === void 0) continue;
		if (floor !== void 0 && input.timestamp === void 0) reportUntimed(entry, report);
		if (floor !== void 0 && Date.parse(occurrence.timestamp) < floor) {
			truncated = true;
			continue;
		}
		events.push(occurrence);
	}
	return {
		events,
		truncated: truncated && result.cursor !== null
	};
}
function selectEvent(entry, ctx, args, { occurrence }, report) {
	const { match, transform } = entry.definition;
	try {
		const matched = match === void 0 || match(ctx, occurrence, args);
		if (!matched) return void 0;
		if (typeof matched.then === "function") {
			Promise.resolve(matched).catch(report);
			throw new TypeError("match must return a boolean, not a promise");
		}
		if (transform === void 0) return occurrence;
		const shaped = transform(ctx, occurrence, args);
		return {
			eventId: shaped.eventId ?? occurrence.eventId,
			name: occurrence.name,
			timestamp: shaped.timestamp ?? occurrence.timestamp,
			data: shaped.data,
			...shaped._meta === void 0 ? {} : { _meta: shaped._meta }
		};
	} catch (error) {
		report(error);
		return;
	}
}
async function checkedSelection(entry, occurrence, report) {
	if (entry.definition.transform === void 0) return occurrence;
	try {
		const parsed = await entry.parsePayload(occurrence.data);
		if (parsed.ok) return serialisable(entry, {
			...occurrence,
			data: parsed.data
		}, report);
		report(/* @__PURE__ */ new Error(`event '${entry.name}': dropped an event whose transform output does not match payloadSchema: ${parsed.error}`));
	} catch (error) {
		report(error);
	}
}
var PollSource = class {
	#deps;
	#leases;
	#starting = /* @__PURE__ */ new Map();
	#maxNextPollMs;
	constructor(deps) {
		this.#deps = deps;
		this.#maxNextPollMs = Math.floor(deps.pollSubscriptionTtlMs / 2);
		this.#leases = new LeaseTable(deps.pollSubscriptionTtlMs, (lease) => {
			if (lease.terminated === void 0) this.#unsubscribe(lease);
		});
	}
	get size() {
		return this.#leases.size;
	}
	countOf(principal) {
		return this.#leases.countOf(principal);
	}
	async handlePoll(params, ctx) {
		let key = "";
		const { entry, principal, args } = await this.#deps.validator.validate("poll", params, ctx, async (principal$1, rawArgs) => {
			key = await leaseKey(principal$1, params.name, rawArgs);
			this.#throwTerminated(key);
		});
		const { lease, created } = await this.#lease(key, entry, principal, args);
		const fields = {
			name: entry.name,
			subscriptionId: lease.subscriptionId,
			principal,
			mode: "poll",
			signal: ctx.mcpReq.signal
		};
		const maxEvents = Math.min(params.maxEvents ?? DEFAULT_MAX_EVENTS, MAX_POLL_EVENTS);
		const cursor = params.cursor ?? null;
		const { check } = entry.definition;
		if (check === void 0) {
			const selectCtx = makeContext(fields);
			const { replay } = entry;
			const read = this.#deps.buffer.read(entry.name, replay ? cursor : lease.position ?? null, {
				maxEvents,
				maxAgeMs: replay ? params.maxAgeMs : void 0,
				select: (buffered) => selectEvent(entry, selectCtx, args, buffered, this.#deps.report)
			});
			if (!replay) lease.position = read.cursor;
			const events$1 = (await Promise.all(read.events.map((occurrence) => checkedSelection(entry, occurrence, this.#deps.report)))).filter((occurrence) => occurrence !== void 0);
			const nextPollMs$1 = this.#nextPollMs(void 0);
			return replay ? {
				...read,
				events: events$1,
				nextPollMs: nextPollMs$1
			} : {
				events: events$1,
				cursor: null,
				truncated: false,
				hasMore: read.hasMore,
				nextPollMs: nextPollMs$1
			};
		}
		const result = await check(makeContext({
			...fields,
			maxEvents,
			maxAgeMs: params.maxAgeMs
		}), args, cursor);
		const nextPollMs = this.#nextPollMs(result.nextPollMs);
		if (cursor === null && (created || result.cursor !== null)) return {
			events: [],
			cursor: result.cursor,
			truncated: false,
			hasMore: false,
			nextPollMs
		};
		const { events, truncated } = await checkedEvents(entry, result, params.maxAgeMs, this.#deps.report);
		return {
			events,
			cursor: result.cursor,
			truncated,
			hasMore: result.hasMore === true,
			nextPollMs
		};
	}
	async terminate(name, error, subscriptionId) {
		const ended = [];
		this.#leases.forEach(name, (lease) => {
			if (lease.terminated !== void 0 || subscriptionId !== void 0 && lease.subscriptionId !== subscriptionId) return;
			lease.terminated = error;
			if (lease.starting) abortQuietly(lease.ended);
			else ended.push(lease);
		});
		await Promise.all(ended.map((lease) => this.#unsubscribe(lease)));
	}
	clear() {
		this.#leases.clear();
		this.#starting.clear();
	}
	#nextPollMs(value) {
		const ms = typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.ceil(value)) : this.#deps.defaultNextPollMs;
		return Math.min(ms, this.#maxNextPollMs);
	}
	#throwTerminated(key) {
		const terminated = this.#leases.get(key)?.terminated;
		if (terminated === void 0) return;
		this.#leases.delete(key);
		throw terminated;
	}
	async #lease(key, entry, principal, args) {
		const pending = this.#starting.get(key);
		if (pending !== void 0) await pending;
		if (this.#leases.get(key) === void 0) this.#deps.validator.assertCapacity(principal);
		const { lease, created } = this.#leases.touch(key, () => ({
			subscriptionId: globalThis.crypto.randomUUID(),
			name: entry.name,
			principal,
			args,
			entry,
			ended: new AbortController(),
			starting: true
		}));
		if (!created) return {
			lease,
			created
		};
		const ctx = makeContext({
			name: entry.name,
			subscriptionId: lease.subscriptionId,
			principal,
			mode: "poll",
			signal: lease.ended.signal
		});
		const starting = (async () => {
			try {
				await entry.definition.onSubscribe?.(ctx, args);
			} catch (error) {
				throw lease.terminated ?? error;
			}
			lease.starting = false;
			if (lease.terminated !== void 0) {
				await this.#unsubscribe(lease);
				throw lease.terminated;
			}
		})();
		this.#starting.set(key, starting);
		try {
			await starting;
		} catch (error) {
			this.#leases.delete(key);
			throw error;
		} finally {
			this.#starting.delete(key);
		}
		return {
			lease,
			created
		};
	}
	async #unsubscribe(lease) {
		const { name, subscriptionId, principal, args, entry, ended } = lease;
		abortQuietly(ended);
		const ctx = makeContext({
			name,
			subscriptionId,
			principal,
			mode: "poll",
			signal: AbortSignal.abort()
		});
		try {
			await entry.definition.onUnsubscribe?.(ctx, args);
		} catch (error) {
			this.#deps.report(error);
		}
	}
};

//#endregion
//#region src/ext/events/push.ts
const HEARTBEAT_FLOOR_MS = 5e3;
const MAX_STREAM_BACKLOG_BYTES = 1048576;
const MAX_TIMER_DELAY_MS$1 = 2 ** 31 - 1;
const TERMINAL_KINDS = new Set([
	"forbidden",
	"notFound",
	"unsupported"
]);
function unref$1(timer) {
	timer.unref?.();
	return timer;
}
function untilDrained(stream, flow, ms) {
	const epoch = flow.drained();
	if (stream.epoch !== epoch) {
		stream.epoch = epoch;
		epoch.then(() => stream.wake?.());
	}
	return new Promise((resolve) => {
		const wake = () => {
			clearTimeout(timer);
			if (stream.wake === wake) stream.wake = void 0;
			resolve();
		};
		const timer = unref$1(setTimeout(wake, Math.min(ms, MAX_TIMER_DELAY_MS$1)));
		stream.wake = wake;
	});
}
function errorObject(error) {
	if (error instanceof EventsError) return {
		code: error.code,
		message: error.message,
		...error.data === void 0 ? {} : { data: error.data }
	};
	return {
		code: require_src.ProtocolErrorCode.InternalError,
		message: error instanceof Error ? error.message : String(error)
	};
}
async function checkedBatch(entry, from, result, maxAgeMs, report) {
	const { events, truncated } = await checkedEvents(entry, result, maxAgeMs, report);
	const last = events.length - 1;
	const cursorAt = (index) => index === last ? result.cursor : from;
	return {
		cursor: cursorAt(-1),
		truncated,
		events: events.map((occurrence, index) => ({
			...occurrence,
			cursor: cursorAt(index)
		})),
		position: result.cursor,
		hasMore: result.hasMore === true
	};
}
function pagesOn(batch, from) {
	return batch.hasMore === true && (batch.events.length > 0 || batch.position !== from);
}
function maxAgeSince(floor) {
	return floor === void 0 ? void 0 : Math.max(0, Date.now() - floor);
}
function floorOf(cursor, maxAgeMs) {
	return cursor === null || cursor === void 0 || maxAgeMs === void 0 ? void 0 : Date.now() - maxAgeMs;
}
async function startCheck(entry, ctx, args, from, maxAgeMs, report) {
	const check = entry.definition.check;
	if (from === null) {
		const { cursor } = await check(ctx, args, null);
		return {
			cursor,
			truncated: false,
			events: [],
			position: cursor
		};
	}
	return checkedBatch(entry, from, await check(makeContext({
		...ctx,
		maxAgeMs
	}), args, from), maxAgeMs, report);
}
function replayBuffer(buffer, entry, ctx, args, from, maxAgeMs, report) {
	const { name } = entry;
	if (!entry.replay) return {
		cursor: null,
		truncated: false,
		events: [],
		position: null
	};
	if (from === null) {
		const head = buffer.head(name);
		return {
			cursor: head,
			truncated: false,
			events: [],
			position: head
		};
	}
	const select = (buffered) => selectEvent(entry, ctx, args, buffered, report);
	const start = buffer.read(name, from, {
		maxEvents: 0,
		maxAgeMs,
		select
	});
	const events = [];
	let { cursor: position, hasMore } = start;
	while (hasMore) {
		const read = buffer.read(name, position, {
			maxEvents: 1,
			select
		});
		for (const occurrence of read.events) events.push({
			...occurrence,
			cursor: read.cursor
		});
		({cursor: position, hasMore} = read);
	}
	return {
		cursor: events.length === 0 ? position : start.cursor,
		truncated: start.truncated,
		events,
		position
	};
}
var StreamSet = class {
	#deps;
	#streams = /* @__PURE__ */ new Set();
	constructor(deps) {
		this.#deps = deps;
	}
	get size() {
		return this.#streams.size;
	}
	countOf(principal) {
		let count = 0;
		for (const stream of this.#streams) if (stream.ctx.principal === principal) count += 1;
		return count;
	}
	async open(params, ctx, flow) {
		const floor = floorOf(params.cursor, params.maxAgeMs);
		const { entry, principal, args } = await this.#deps.validator.validate("push", params, ctx);
		this.#deps.validator.assertCapacity(principal);
		const stream = this.#create(entry, principal, args, params, ctx, flow, entry.kind === "check" ? floor : void 0);
		const result = { _meta: { [_modelcontextprotocol_core_internal.SUBSCRIPTION_ID_META_KEY]: ctx.mcpReq.id } };
		try {
			await entry.definition.onSubscribe?.(stream.ctx, args);
		} catch (error) {
			this.#streams.delete(stream);
			stream.ended.abort();
			throw stream.stopped?.error ?? error;
		}
		let checked;
		try {
			if (entry.kind === "check" && stream.stopped === void 0) checked = await startCheck(entry, makeContext({
				...stream.ctx,
				maxEvents: DEFAULT_MAX_EVENTS
			}), args, params.cursor ?? null, maxAgeSince(floor), this.#deps.report);
		} catch (error) {
			await this.#abandon(stream);
			throw stream.stopped?.error ?? error;
		}
		if (stream.stopped !== void 0) {
			await this.#abandon(stream);
			if (stream.stopped.error !== void 0) throw stream.stopped.error;
			return result;
		}
		stream.live = true;
		const { buffer, report } = this.#deps;
		const from = params.cursor ?? null;
		this.#send(stream, checked ?? replayBuffer(buffer, stream.entry, stream.ctx, stream.args, from, params.maxAgeMs, report), true, false);
		const more = checked !== void 0 && pagesOn(checked, from);
		stream.skipping = checked?.truncated === true && more;
		this.#scheduleCheck(stream, more);
		await stream.done;
		return result;
	}
	fanOut(name, buffered, cursor) {
		for (const stream of this.#streams) {
			if (!stream.live || stream.entry.name !== name) continue;
			stream.position = cursor;
			const occurrence = selectEvent(stream.entry, stream.ctx, stream.args, buffered, this.#deps.report);
			if (occurrence !== void 0) this.#writeEvent(stream, {
				...occurrence,
				cursor
			});
		}
	}
	update(previous, next) {
		for (const stream of this.#streams) if (stream.entry === previous) stream.entry = next;
	}
	async terminate(name, error, subscriptionId) {
		const ending = [];
		for (const stream of this.#streams) {
			if (stream.entry.name !== name || subscriptionId !== void 0 && stream.ctx.subscriptionId !== subscriptionId) continue;
			ending.push(this.#end(stream, error));
		}
		await Promise.all(ending);
	}
	closeAll() {
		for (const stream of this.#streams) this.#drop(stream);
	}
	#create(entry, principal, args, params, ctx, flow, floor) {
		let finish;
		const done = new Promise((resolve) => finish = resolve);
		const ended = new AbortController();
		const max = this.#deps.heartbeatMs;
		const stream = {
			entry,
			args,
			requestId: ctx.mcpReq.id,
			grant: Math.min(Math.max(params.heartbeatMs ?? max, HEARTBEAT_FLOOR_MS), max),
			notify: ctx.mcpReq.notify,
			...flow !== void 0 && { flow },
			ended,
			ctx: makeContext({
				name: entry.name,
				subscriptionId: globalThis.crypto.randomUUID(),
				principal,
				mode: "push",
				signal: ended.signal
			}),
			floor,
			done,
			finish,
			live: false,
			position: null,
			queue: Promise.resolve(),
			waiting: 0,
			dropping: false,
			skipping: false
		};
		this.#streams.add(stream);
		const { signal } = ctx.mcpReq;
		signal.addEventListener("abort", () => this.#drop(stream), { once: true });
		if (signal.aborted) this.#drop(stream);
		return stream;
	}
	#send(stream, batch, active, counted = true) {
		if (active) this.#write(stream, _modelcontextprotocol_core_ext_events.EVENTS_ACTIVE_NOTIFICATION, {
			cursor: batch.cursor,
			truncated: batch.truncated,
			heartbeatMs: stream.grant
		});
		for (const event of batch.events) this.#writeEvent(stream, event, counted);
		stream.position = batch.position;
	}
	#writeEvent(stream, event, counted = true) {
		this.#write(stream, _modelcontextprotocol_core_ext_events.EVENTS_EVENT_NOTIFICATION, checkedSelection(stream.entry, event, this.#deps.report), counted);
	}
	#scheduleCheck(stream, now = false) {
		if (!stream.live || stream.entry.kind !== "check") return;
		stream.queue.then(() => {
			if (!stream.live) return;
			const delay = now ? 0 : Math.min(this.#deps.checkIntervalMs, MAX_TIMER_DELAY_MS$1);
			stream.checkTimer = unref$1(setTimeout(() => void this.#check(stream), delay));
		});
	}
	async #check(stream) {
		const from = stream.position;
		const maxAgeMs = maxAgeSince(stream.floor);
		const ctx = makeContext({
			...stream.ctx,
			maxEvents: DEFAULT_MAX_EVENTS,
			maxAgeMs
		});
		let more = false;
		try {
			const result = await stream.entry.definition.check(ctx, stream.args, from);
			const batch = await checkedBatch(stream.entry, from, result, maxAgeMs, this.#deps.report);
			if (!stream.live) return;
			this.#send(stream, batch, batch.truncated && !stream.skipping);
			more = pagesOn(batch, from);
			stream.skipping = batch.truncated && more;
		} catch (error) {
			if (!stream.live) return;
			if (error instanceof EventsError && TERMINAL_KINDS.has(error.kind)) {
				this.#end(stream, error);
				return;
			}
			this.#write(stream, _modelcontextprotocol_core_ext_events.EVENTS_ERROR_NOTIFICATION, { error: errorObject(error) });
		}
		this.#scheduleCheck(stream, more);
	}
	#write(stream, method, params, event = false) {
		const { flow } = stream;
		const { maxEvents } = this.#deps.buffer;
		if (event) {
			if (stream.entry.kind === "emitOnly" && stream.waiting >= maxEvents && this.#stalled(stream)) {
				this.#dropStalled(stream);
				return;
			}
			stream.waiting += 1;
			if (stream.waiting >= maxEvents) stream.fullSince ??= Date.now();
		}
		const queuedAfterEnd = !this.#streams.has(stream);
		stream.queue = stream.queue.then(async () => {
			try {
				const resolved = await params;
				if (resolved === void 0 || !await this.#room(stream)) return;
				if (!this.#writesAfterEnd(stream, method, queuedAfterEnd)) return;
				const _meta = {
					...resolved._meta,
					[_modelcontextprotocol_core_internal.SUBSCRIPTION_ID_META_KEY]: stream.requestId
				};
				stream.writingSince = Date.now();
				try {
					await stream.notify({
						method,
						params: {
							...resolved,
							_meta
						}
					});
				} finally {
					stream.writingSince = void 0;
				}
				if ((flow?.backlog() ?? 0) > MAX_STREAM_BACKLOG_BYTES) stream.overSince ??= Date.now();
				this.#armHeartbeat(stream);
			} finally {
				if (event) {
					stream.waiting -= 1;
					if (stream.waiting < maxEvents) stream.fullSince = void 0;
				}
			}
		}).catch(() => this.#drop(stream));
	}
	#stalled(stream) {
		const { flow, writingSince, fullSince } = stream;
		if (flow !== void 0) return flow.backlog() > MAX_STREAM_BACKLOG_BYTES;
		const now = Date.now();
		return writingSince !== void 0 && now - writingSince > stream.grant || fullSince !== void 0 && now - fullSince >= stream.grant;
	}
	#writesAfterEnd(stream, method, queuedAfterEnd) {
		if (this.#streams.has(stream) || method === _modelcontextprotocol_core_ext_events.EVENTS_TERMINATED_NOTIFICATION) return true;
		return method !== _modelcontextprotocol_core_ext_events.EVENTS_HEARTBEAT_NOTIFICATION && !queuedAfterEnd && !stream.dropping;
	}
	#armHeartbeat(stream) {
		if (!stream.live) return;
		clearTimeout(stream.heartbeat);
		stream.heartbeat = unref$1(setTimeout(() => this.#write(stream, _modelcontextprotocol_core_ext_events.EVENTS_HEARTBEAT_NOTIFICATION, { cursor: stream.position }), Math.min(stream.grant, MAX_TIMER_DELAY_MS$1)));
	}
	async #room(stream) {
		const { flow } = stream;
		if (flow === void 0) return true;
		while (flow.backlog() > MAX_STREAM_BACKLOG_BYTES) {
			const now = Date.now();
			stream.overSince ??= now;
			const left = stream.overSince + stream.grant - now;
			if (left <= 0 || !this.#streams.has(stream)) {
				this.#dropStalled(stream);
				return false;
			}
			await untilDrained(stream, flow, left);
		}
		stream.overSince = void 0;
		return true;
	}
	#dropStalled(stream) {
		this.#drop(stream);
		stream.flow?.abort();
	}
	#drop(stream) {
		stream.dropping = true;
		this.#end(stream);
	}
	#end(stream, error) {
		if (!this.#streams.delete(stream)) return Promise.resolve();
		abortQuietly(stream.ended);
		clearTimeout(stream.heartbeat);
		clearTimeout(stream.checkTimer);
		const { flow } = stream;
		if (flow !== void 0 && flow.backlog() > MAX_STREAM_BACKLOG_BYTES) {
			stream.dropping = true;
			flow.abort();
		}
		stream.wake?.();
		if (!stream.live) {
			stream.stopped = error === void 0 ? {} : { error };
			return Promise.resolve();
		}
		stream.live = false;
		if (error !== void 0) this.#write(stream, _modelcontextprotocol_core_ext_events.EVENTS_TERMINATED_NOTIFICATION, { error: errorObject(error) });
		const unsubscribed = this.#unsubscribe(stream);
		unsubscribed.then(() => stream.queue).then(() => stream.finish());
		return unsubscribed;
	}
	async #abandon(stream) {
		this.#streams.delete(stream);
		stream.ended.abort();
		await this.#unsubscribe(stream);
	}
	async #unsubscribe(stream) {
		try {
			await stream.entry.definition.onUnsubscribe?.(makeContext({
				...stream.ctx,
				signal: AbortSignal.abort()
			}), stream.args);
		} catch (error) {
			this.#deps.report(error);
		}
	}
};

//#endregion
//#region src/ext/events/registry.ts
const UPDATABLE = [
	"description",
	"inputSchema",
	"payloadSchema",
	"_meta"
];
function deliveryModes(delivery, webhookEnabled) {
	const modes = [];
	if (delivery?.poll !== false) modes.push("poll");
	if (delivery?.push !== false) modes.push("push");
	if (webhookEnabled && delivery?.webhook !== false) modes.push("webhook");
	return modes;
}
function changedSchema(previous, next) {
	if (canonicalJson(previous.inputJson) !== canonicalJson(next.inputJson)) return "inputSchema";
	if (canonicalJson(previous.payloadJson) !== canonicalJson(next.payloadJson)) return "payloadSchema";
}
function isObject(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function payloadJsonOf(name, payloadSchema) {
	const json = require_src.standardSchemaToJsonSchema(payloadSchema, "output");
	if (json.type !== "object") throw new TypeError(`event '${name}': payloadSchema must describe an object (its JSON Schema has type ${JSON.stringify(json.type) ?? "none"})`);
	return json;
}
function createEntry(name, definition, untimed = {}) {
	const { inputSchema, payloadSchema } = definition;
	const entry = {
		name,
		kind: definition.emitOnly === true ? "emitOnly" : "check",
		replay: definition.emitOnly !== true || definition.replay !== false,
		definition,
		inputJson: inputSchema === void 0 ? { type: "object" } : require_src.standardSchemaToJsonSchema(inputSchema, "input"),
		payloadJson: payloadJsonOf(name, payloadSchema),
		untimed,
		modes: (webhookEnabled) => deliveryModes(definition.delivery, webhookEnabled),
		parseArguments: async (args) => {
			const value = args ?? {};
			if (inputSchema === void 0) {
				if (isObject(value)) return value;
				throw new EventsError("invalidParams", `Invalid arguments for event ${name}: expected an object`);
			}
			const parsed = await require_src.validateStandardSchema(inputSchema, value);
			if (!parsed.success) throw new EventsError("invalidParams", `Invalid arguments for event ${name}: ${parsed.error}`);
			return parsed.data;
		},
		parsePayload: async (data) => {
			const parsed = await require_src.validateStandardSchema(payloadSchema, data);
			return parsed.success ? {
				ok: true,
				data: parsed.data
			} : {
				ok: false,
				error: parsed.error
			};
		}
	};
	return Object.freeze(entry);
}
var EventRegistry = class {
	#entries = /* @__PURE__ */ new Map();
	register(name, definition) {
		const entry = createEntry(name, definition);
		const previous = this.#entries.get(name);
		if (previous !== void 0 && changedSchema(previous, entry) === void 0) throw new TypeError(`event '${name}' is already registered`);
		this.#entries.set(name, entry);
		return entry;
	}
	update(entry, changes) {
		const defined = Object.fromEntries(UPDATABLE.filter((key) => changes[key] !== void 0).map((key) => [key, changes[key]]));
		const next = createEntry(entry.name, {
			...entry.definition,
			...defined
		}, entry.untimed);
		this.#entries.set(entry.name, next);
		return next;
	}
	get(name) {
		return this.#entries.get(name);
	}
	require(name) {
		const entry = this.#entries.get(name);
		if (entry === void 0) throw new EventsError("notFound", `Unknown event type: ${name}`, { kind: "event" });
		return entry;
	}
	list() {
		return [...this.#entries.values()];
	}
	remove(name) {
		const entry = this.#entries.get(name);
		this.#entries.delete(name);
		return entry;
	}
};

//#endregion
//#region src/ext/events/store.ts
/**
* The default {@linkcode WebhookSubscriptionStore}: webhook subscriptions in
* this process's memory. They are lost on restart, and replicas do not share
* them; give replicas one shared store instead.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
var InMemoryWebhookSubscriptionStore = class {
	#records = /* @__PURE__ */ new Map();
	get(id) {
		return Promise.resolve(this.#records.get(id));
	}
	put(record) {
		this.#records.set(record.id, record);
		return Promise.resolve();
	}
	delete(id) {
		return Promise.resolve(this.#records.delete(id));
	}
	async *listByName(name) {
		for (const record of this.#records.values()) if (record.name === name) yield record;
	}
};

//#endregion
//#region src/ext/events/testHook.ts
const EVENTS_TEST_HOOK = Symbol.for("mcp.events.testHook");
function installTestHook(target, hook) {
	Object.defineProperty(target, EVENTS_TEST_HOOK, {
		value: hook,
		enumerable: false
	});
}

//#endregion
//#region src/ext/events/validation.ts
const PRINCIPAL_SHARE_DIVISOR = 4;
const MAX_ARGUMENTS_LENGTH = 65536;
const MAX_REQUEST_LENGTH = 131072;
function notOffered(message, mode) {
	return new EventsError("unsupported", message, {
		feature: "deliveryMode",
		value: mode
	});
}
function assertRequestLength(request, { mcpReq }) {
	const { envelope, inputResponses, droppedInputResponseKeys } = mcpReq;
	if (canonicalJson({
		request,
		envelope,
		inputResponses,
		droppedInputResponseKeys,
		requestState: mcpReq.requestState()
	}).length > MAX_REQUEST_LENGTH) throw new EventsError("invalidParams", `request must be at most ${MAX_REQUEST_LENGTH} characters as canonical JSON`);
}
var SubscriptionValidator = class {
	#deps;
	constructor(deps) {
		this.#deps = deps;
	}
	async validate(mode, params, ctx, beforeParse) {
		const webhook = mode === "webhook";
		if (webhook && !this.#deps.webhookEnabled) throw notOffered("This server does not offer webhook delivery", mode);
		const principal = await this.principalOf(ctx);
		if (webhook && principal === null) throw new EventsError("forbidden", "Webhook subscriptions need an authenticated principal");
		const entry = this.#deps.registry.require(params.name);
		if (!entry.modes(this.#deps.webhookEnabled).includes(mode)) throw notOffered(`Event type ${params.name} does not offer ${mode} delivery`, mode);
		const rawArgs = params.arguments ?? {};
		if (canonicalJson(rawArgs).length > MAX_ARGUMENTS_LENGTH) throw new EventsError("invalidParams", `arguments must be at most ${MAX_ARGUMENTS_LENGTH} characters as canonical JSON`);
		await beforeParse?.(principal, rawArgs);
		return {
			entry,
			principal,
			args: await entry.parseArguments(rawArgs)
		};
	}
	async principalOf(ctx) {
		return await this.#deps.getPrincipal?.(ctx) ?? null;
	}
	assertCapacity(principal, adopted = 0) {
		const max = this.#deps.maxSubscriptions;
		if (this.#deps.subscriptionCount() >= max) throw new EventsError("resourceExhausted", "Subscription limit reached", {
			limit: "subscriptions",
			max
		});
		if (this.#deps.getPrincipal === void 0) return;
		const share = Math.max(1, Math.floor(max / PRINCIPAL_SHARE_DIVISOR));
		if (this.#deps.principalSubscriptionCount(principal) + adopted >= share) throw new EventsError("resourceExhausted", "Subscription limit for this principal reached", {
			limit: "principalSubscriptions",
			max: share
		});
	}
};

//#endregion
//#region src/ext/events/webhookSubscriptions.ts
const TTL_FLOOR_MS = 6e4;
const ROTATION_GRACE_MS = 3e5;
const MAX_TIMER_DELAY_MS = 2 ** 31 - 1;
const EXPIRY_RETRY_MS = 6e4;
const FAN_OUT_RETRY_DELAYS_MS = [100, 200];
const DROP_REPORT_INTERVAL_MS = 6e4;
const MAX_CALLBACK_URL_LENGTH = 2048;
const encoder = new TextEncoder();
let unwatched;
function unwatchedSignal() {
	unwatched ??= new AbortController().signal;
	return unwatched;
}
function takeTermination(subscribing) {
	const { terminated } = subscribing;
	subscribing.terminated = void 0;
	return terminated;
}
function unref(timer) {
	timer.unref?.();
	return timer;
}
function enqueue(queues, key, task) {
	const run = (queues.get(key) ?? Promise.resolve()).then(task);
	const ran = run.then(() => {}, () => {});
	queues.set(key, ran);
	ran.then(() => {
		if (queues.get(key) === ran) queues.delete(key);
	});
	return run;
}
function isExpired(record) {
	return record.expiresAt <= Date.now();
}
function grantMs(ttlMs, maxMs) {
	return ttlMs === void 0 || ttlMs === null ? maxMs : Math.min(maxMs, Math.max(TTL_FLOOR_MS, ttlMs));
}
async function subscriptionIdOf(principal, url, name, rawArgs) {
	const digest = await globalThis.crypto.subtle.digest("SHA-256", encoder.encode(canonicalJson([
		principal,
		url,
		name,
		rawArgs
	])));
	let binary = "";
	for (const byte of new Uint8Array(digest)) binary += String.fromCodePoint(byte);
	return `sub_${btoa(binary).replaceAll("+", "-").replaceAll("/", "_").slice(0, 22)}`;
}
function notFound() {
	return new EventsError("notFound", "Subscription not found", { kind: "subscription" });
}
var WebhookSubscriptions = class {
	#deps;
	#engine;
	#watched = /* @__PURE__ */ new Map();
	#byId = /* @__PURE__ */ new Map();
	#subscribing = /* @__PURE__ */ new Set();
	#ending = /* @__PURE__ */ new Set();
	#starting = /* @__PURE__ */ new Set();
	#types = /* @__PURE__ */ new Map();
	#pending = /* @__PURE__ */ new Map();
	#drops = /* @__PURE__ */ new Map();
	#failedPasses = /* @__PURE__ */ new Set();
	#recoveryEnds = /* @__PURE__ */ new Set();
	#waiters = /* @__PURE__ */ new Set();
	#recoveredAt;
	#strandedAfterMs = STRANDED_AFTER_MS;
	constructor(deps) {
		this.#deps = deps;
		this.#engine = new WebhookEngine({
			sender: deps.sender,
			store: deps.store,
			trustedOrigins: deps.trustedOrigins,
			onerror: (error) => deps.report(error),
			watches: (id) => this.#watched.has(id),
			retryDelaysMs: deps.retryDelaysMs,
			retryQueue: deps.retryQueue,
			onchange: () => this.#wake()
		});
	}
	get size() {
		return this.#count(() => true);
	}
	countOf(principal) {
		return this.#count((held) => held === principal);
	}
	get watching() {
		return this.#watched.size;
	}
	get delivering() {
		return this.#engine.size;
	}
	async subscribe(params, ctx) {
		this.#recover();
		const floor = floorOf(params.cursor, params.maxAgeMs);
		const { url, secret } = params.delivery;
		const valid = await this.#deps.validator.validate("webhook", params, ctx, () => {
			this.#assertCallback(url);
			if (parseWebhookSecret(secret) === void 0) throw new EventsError("invalidParams", "delivery.secret must be whsec_ followed by base64 of 24 to 64 bytes");
		});
		const id = await subscriptionIdOf(valid.principal, url, valid.entry.name, params.arguments ?? {});
		const ttl = grantMs(params.ttlMs, this.#deps.webhookTtlMs);
		const subscribing = {
			id,
			name: valid.entry.name,
			principal: valid.principal,
			signal: ctx.mcpReq.signal,
			startedAt: Date.now()
		};
		this.#subscribing.add(subscribing);
		try {
			return await enqueue(this.#byId, id, async () => {
				const endings = [...this.#ending].filter((ending) => ending.id === id && ending.name === subscribing.name);
				const existing = await this.#unexpired(id);
				if (existing === void 0) for (const ending of endings) this.#ending.delete(ending);
				else subscribing.terminated ??= endings[0]?.error;
				return existing === void 0 ? this.#create(id, valid, params, ttl, subscribing, floor) : this.#refresh(existing, valid, params, ttl, subscribing, floor);
			});
		} finally {
			this.#subscribing.delete(subscribing);
			const left = takeTermination(subscribing);
			if (left !== void 0 && subscribing.ending === void 0) await this.#end(id, subscribing.name, left).catch((error) => this.#deps.report(error));
		}
	}
	async unsubscribe(params, ctx) {
		this.#recover();
		const { entry, principal } = await this.#deps.validator.validate("webhook", params, ctx);
		const id = await subscriptionIdOf(principal, params.delivery.url, entry.name, params.arguments ?? {});
		return enqueue(this.#byId, id, async () => {
			const record = await this.#unexpired(id);
			if (record === void 0 || !await this.#deps.store.delete(id)) throw notFound();
			const watched = this.#watched.get(id);
			this.#release(id);
			await this.#unsubscribed(record, watched);
			return {};
		});
	}
	fanOut(name, buffered, { cursor, previous }) {
		this.#recover();
		const entry = this.#deps.registry.get(name);
		if (entry === void 0 || entry.definition.delivery?.webhook === false) return;
		let pass = this.#pending.get(name);
		if (pass?.entry !== entry) {
			const started = {
				what: "a pass",
				entry,
				emits: [],
				dropped: false,
				stranded: false,
				run: () => {
					if (this.#pending.get(name) === started) this.#pending.delete(name);
					if (this.#failedPasses.delete(name)) started.dropped = true;
					return this.#deliverPass(started).catch((error) => this.#deps.report(error));
				},
				lost: () => this.#failedPasses.add(name)
			};
			this.#pending.set(name, started);
			this.#queueTask(name, started);
			pass = started;
		}
		pass.emits.push({
			buffered,
			cursor,
			previous
		});
		if (pass.emits.length <= MAX_HELD_MESSAGES) return;
		const oldest = pass.emits.shift();
		pass.dropped = true;
		this.#reportDrop(name, oldest.buffered.occurrence.eventId);
	}
	update(previous, next) {
		for (const watched of this.#watched.values()) if (watched.entry === previous) watched.entry = next;
	}
	async terminate(name, error, subscriptionId) {
		this.#recover();
		const ids = /* @__PURE__ */ new Set();
		if (subscriptionId === void 0) {
			for await (const record of this.#deps.store.listByName(name)) ids.add(record.id);
			for (const subscribing of this.#subscribing) if (subscribing.name === name) ids.add(subscribing.id);
		} else ids.add(subscriptionId);
		await Promise.all([...ids].map((id) => this.#end(id, name, error)));
	}
	async settled(signal) {
		this.#recover();
		while (signal?.aborted !== true && (this.#types.size > 0 || this.#recoveryEnds.size > 0 || this.#engine.busy)) {
			await this.#change(signal);
			this.#recover();
		}
	}
	redeliver(redelivery) {
		this.#recover();
		return this.#engine.redeliver(redelivery);
	}
	async #change(signal) {
		let wake;
		let timer;
		try {
			await new Promise((resolve) => {
				wake = resolve;
				this.#waiters.add(wake);
				timer = setTimeout(wake, RECOVER_EVERY_MS);
				signal?.addEventListener("abort", wake, { once: true });
			});
		} finally {
			clearTimeout(timer);
			this.#waiters.delete(wake);
			signal?.removeEventListener("abort", wake);
		}
	}
	#wake() {
		for (const wake of this.#waiters) wake();
	}
	#queueTask(name, task) {
		const queue = this.#types.get(name);
		if (queue !== void 0) {
			queue.waiting.push(task);
			return;
		}
		this.#types.set(name, { waiting: [task] });
		queueMicrotask(() => this.#next(name));
	}
	#next(name) {
		const queue = this.#types.get(name);
		if (queue === void 0 || queue.running !== void 0) return;
		const task = queue.waiting.shift();
		if (task === void 0) {
			this.#types.delete(name);
			this.#wake();
			return;
		}
		queue.running = task;
		task.progressAt = Date.now();
		task.run().then(() => this.#finish(name, task));
	}
	#finish(name, task) {
		const queue = this.#types.get(name);
		if (queue?.running !== task) return;
		queue.running = void 0;
		this.#next(name);
	}
	strandAfter(ms) {
		this.#strandedAfterMs = ms;
		this.#engine.strandAfter(ms);
	}
	clear() {
		for (const watched of this.#watched.values()) this.#stop(watched);
		this.#watched.clear();
		this.#subscribing.clear();
		this.#starting.clear();
		this.#recoveryEnds.clear();
		this.#pending.clear();
		this.#failedPasses.clear();
		for (const drops of this.#drops.values()) clearTimeout(drops.timer);
		this.#drops.clear();
		this.#engine.clear();
	}
	#assertCallback(url) {
		if (url.length > MAX_CALLBACK_URL_LENGTH) throw new EventsError("invalidParams", `delivery.url must be at most ${MAX_CALLBACK_URL_LENGTH} characters`);
		let parsed;
		try {
			parsed = new URL(url);
		} catch {
			parsed = void 0;
		}
		if (parsed !== void 0 && (parsed.protocol === "https:" || this.#deps.trustedOrigins.has(parsed.origin))) return;
		throw new EventsError("invalidParams", "delivery.url must be an absolute https URL, or one whose origin is in trustedOrigins");
	}
	async #create(id, valid, params, ttl, subscribing, floor) {
		const { entry, args } = valid;
		const principal = valid.principal;
		const { url, secret } = params.delivery;
		this.#release(id);
		this.#deps.validator.assertCapacity(principal, this.#adopted(principal));
		this.#starting.add(subscribing);
		try {
			await this.#engine.verify(principal, url, secret, id, subscribing.signal);
			const watched = this.#watch(id, entry, principal, args, true);
			try {
				await entry.definition.onSubscribe?.(watched.ctx, args);
			} catch (error) {
				watched.ended.abort();
				this.#engine.forget(id);
				throw error;
			}
			const from = params.cursor ?? null;
			const now = Date.now();
			const record = {
				id,
				principal,
				name: entry.name,
				arguments: params.arguments ?? {},
				url,
				secret,
				expiresAt: now + ttl,
				createdAt: now
			};
			let start;
			let endedHere = false;
			let gone = false;
			try {
				start = entry.kind === "check" ? await this.#startCheck(record, watched, from, maxAgeSince(floor), subscribing) : await this.#startEmitOnly(record, watched, from, params.maxAgeMs, subscribing);
				const terminated = takeTermination(subscribing);
				if (terminated !== void 0) {
					endedHere = await subscribing.ending === true;
					gone = !await this.#deps.store.delete(id);
					throw terminated;
				}
			} catch (error) {
				watched.ended.abort();
				if (!endedHere) this.#engine.forget(id);
				if (!gone) await this.#unsubscribed(record, watched);
				throw error;
			}
			this.#watched.set(id, watched);
			this.#arm(watched, record.expiresAt);
			this.#send(record, start, start.cursor);
			if (entry.kind === "check") {
				watched.position = start.position;
				watched.floor = floor;
				const more = pagesOn(start, from);
				watched.skipping = start.truncated && more;
				this.#schedule(watched, more);
			}
			return {
				id,
				refreshBefore: new Date(record.expiresAt).toISOString(),
				cursor: start.cursor,
				truncated: start.truncated
			};
		} finally {
			this.#starting.delete(subscribing);
		}
	}
	async #startCheck(record, watched, from, maxAgeMs, subscribing) {
		const ctx = makeContext({
			...watched.ctx,
			maxEvents: DEFAULT_MAX_EVENTS
		});
		const start = await startCheck(watched.entry, ctx, watched.args, from, maxAgeMs, this.#deps.report);
		const terminated = takeTermination(subscribing);
		if (terminated !== void 0) throw terminated;
		this.#engine.track(record.id, start.cursor);
		await this.#deps.store.put(record);
		return start;
	}
	#startEmitOnly(record, watched, from, maxAgeMs, subscribing) {
		const { buffer, report } = this.#deps;
		const replay = replayBuffer(buffer, watched.entry, watched.ctx, watched.args, from, maxAgeMs, report);
		this.#pending.delete(record.name);
		return new Promise((resolve, reject) => {
			const task = {
				what: `the replay of subscription ${record.id}`,
				stranded: false,
				run: () => this.#replay(record, watched, replay, subscribing, task).then(resolve, reject),
				lost: () => this.#engine.markGap(record, replay.cursor)
			};
			this.#queueTask(record.name, task);
		});
	}
	async #replay(record, watched, replay, subscribing, task) {
		const { report } = this.#deps;
		const terminated = takeTermination(subscribing);
		if (terminated !== void 0) throw terminated;
		this.#engine.track(record.id, replay.cursor);
		await this.#deps.store.put(record);
		const checked = await Promise.all(replay.events.map((event) => checkedSelection(watched.entry, event, report)));
		if (task.stranded) return {
			...replay,
			events: []
		};
		for (const event of checked) if (event !== void 0) this.#engine.deliver(record, event, event.cursor ?? null, replay.cursor);
		this.#engine.advance(record.id, replay.position);
		return {
			...replay,
			events: []
		};
	}
	async #refresh(record, valid, params, ttl, subscribing, floor) {
		const { id } = record;
		const now = Date.now();
		const { secret } = params.delivery;
		const rotated = secret === record.secret ? {} : {
			secret,
			previousSecret: {
				secret: record.secret,
				expiresAt: now + ROTATION_GRACE_MS
			}
		};
		const refreshed = {
			...record,
			...rotated,
			expiresAt: now + ttl
		};
		await this.#endIfTerminated(subscribing, record, false);
		await this.#deps.store.put(refreshed);
		await this.#endIfTerminated(subscribing, refreshed, true);
		const deliveryStatus = this.#engine.status(id);
		const from = params.cursor ?? null;
		const { entry } = valid;
		const watched = this.#watched.get(id);
		const first = watched === void 0 && entry.kind === "emitOnly" && entry.replay && !this.#deps.buffer.serves(entry.name, from) && !this.#engine.restartTold(id);
		const lost = first || watched?.gapCursor !== void 0 && from === watched.gapCursor;
		const start = lost ? this.#deps.buffer.head(entry.name) : from;
		if (this.#engine.watermark(id) === void 0) this.#engine.track(id, entry.replay ? start : null);
		this.#engine.resume(id);
		this.#keep(refreshed, valid, from, floor).gapCursor = first ? from : void 0;
		if (lost) this.#engine.gapAnswered(id);
		const gap = this.#engine.answerGap(id, from);
		return {
			id,
			refreshBefore: new Date(refreshed.expiresAt).toISOString(),
			cursor: this.#engine.watermark(id) ?? null,
			truncated: lost || gap,
			...deliveryStatus === void 0 ? {} : { deliveryStatus }
		};
	}
	#keep(record, { entry, args }, from, floor) {
		let watched = this.#watched.get(record.id);
		if (watched === void 0) {
			watched = this.#watch(record.id, entry, record.principal, args, false);
			watched.position = from;
			watched.floor = floor;
			this.#watched.set(record.id, watched);
			if (entry.kind === "check") {
				watched.fromNow = from === null;
				this.#schedule(watched);
			}
		}
		this.#arm(watched, record.expiresAt);
		return watched;
	}
	#watch(id, entry, principal, args, created) {
		const ended = new AbortController();
		const ctx = makeContext({
			name: entry.name,
			subscriptionId: id,
			principal,
			mode: "webhook",
			signal: ended.signal
		});
		const unarmed = Number.POSITIVE_INFINITY;
		return {
			id,
			entry,
			ended,
			ctx,
			args,
			created,
			expiresAt: unarmed,
			readAt: unarmed,
			position: null
		};
	}
	#count(matches) {
		const now = Date.now();
		let count = 0;
		for (const watched of this.#watched.values()) {
			if (watched.readAt <= now) this.#readAtExpiry(watched);
			if (watched.created && watched.expiresAt > now && matches(watched.ctx.principal)) count += 1;
		}
		for (const subscribing of this.#starting) if (matches(subscribing.principal)) count += 1;
		return count;
	}
	#adopted(principal) {
		const now = Date.now();
		let count = 0;
		for (const watched of this.#watched.values()) if (!watched.created && watched.expiresAt > now && watched.ctx.principal === principal) count += 1;
		return count;
	}
	#arm(watched, expiresAt) {
		watched.expiresAt = expiresAt;
		this.#armIn(watched, Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMER_DELAY_MS));
	}
	#armIn(watched, delay) {
		clearTimeout(watched.expiry);
		watched.readAt = Date.now() + delay;
		watched.expiry = unref(setTimeout(() => this.#readAtExpiry(watched), delay));
	}
	#readAtExpiry(watched) {
		if (watched.reading === true) return;
		watched.reading = true;
		enqueue(this.#byId, watched.id, () => this.#recheck(watched.id)).catch((error) => {
			this.#deps.report(error);
			if (this.#watched.get(watched.id) === watched) this.#armIn(watched, EXPIRY_RETRY_MS);
		}).finally(() => watched.reading = false);
	}
	#later(id, task) {
		enqueue(this.#byId, id, task).catch((error) => this.#deps.report(error));
	}
	async #unexpired(id) {
		const record = await this.#deps.store.get(id);
		if (record === void 0 || !isExpired(record)) return record;
		await this.#expire(record);
	}
	async #recheck(id) {
		const record = await this.#deps.store.get(id);
		if (record === void 0) {
			this.#release(id);
			return;
		}
		if (isExpired(record)) {
			await this.#expire(record);
			return;
		}
		const watched = this.#watched.get(id);
		if (watched !== void 0) this.#arm(watched, record.expiresAt);
	}
	async #expire(record, answered) {
		const deleted = await this.#deps.store.delete(record.id);
		answered?.();
		const watched = this.#watched.get(record.id);
		this.#release(record.id);
		if (deleted) await this.#unsubscribed(record, watched);
		return deleted;
	}
	async #end(id, name, error, answered) {
		const inFlight = [...this.#subscribing].filter((subscribing) => subscribing.id === id && subscribing.name === name);
		if (inFlight.length > 0 && inFlight.every((subscribing) => subscribing.abandoned !== true && subscribing.ending === void 0)) {
			for (const subscribing of inFlight) subscribing.terminated ??= error;
			return;
		}
		const marker = {
			id,
			name,
			error
		};
		this.#ending.add(marker);
		const ending = this.#endNow(id, name, error, answered).finally(() => this.#ending.delete(marker));
		const removed = ending.catch(() => false);
		for (const subscribing of inFlight) {
			subscribing.terminated ??= error;
			const before = subscribing.ending;
			subscribing.ending = Promise.all([before, removed]).then(([earlier, now]) => earlier === true || now);
		}
		await ending;
	}
	async #endNow(id, name, error, answered) {
		const record = await this.#deps.store.get(id);
		if (record?.name !== name) return false;
		return isExpired(record) ? this.#expire(record, answered) : this.#endStored(record, error, answered);
	}
	async #endIfTerminated(subscribing, record, written) {
		const terminated = takeTermination(subscribing);
		if (terminated === void 0) return;
		await (written && await subscribing.ending === true ? this.#deps.store.delete(record.id) : this.#endStored(record, terminated));
		throw terminated;
	}
	async #endStored(record, error, answered) {
		const deleted = await this.#deps.store.delete(record.id);
		for (const ending of this.#ending) if (ending.id === record.id && ending.error === error) this.#ending.delete(ending);
		answered?.();
		if (!deleted) return false;
		const watched = this.#watched.get(record.id);
		this.#release(record.id);
		this.#engine.sendControl(record, {
			type: "terminated",
			error: errorObject(error)
		});
		await this.#unsubscribed(record, watched);
		return true;
	}
	#release(id) {
		const watched = this.#watched.get(id);
		if (watched !== void 0) {
			this.#watched.delete(id);
			this.#stop(watched);
		}
		this.#engine.forget(id);
	}
	#stop(watched) {
		abortQuietly(watched.ended);
		clearTimeout(watched.expiry);
		clearTimeout(watched.checkTimer);
	}
	async #unsubscribed(record, watched) {
		const entry = watched?.entry ?? this.#deps.registry.get(record.name);
		if (entry?.definition.onUnsubscribe === void 0) return;
		const args = watched?.args ?? await this.#argumentsOf(entry, record);
		if (args === void 0) return;
		const ctx = watched?.ctx ?? this.#contextOf(record, AbortSignal.abort());
		try {
			await entry.definition.onUnsubscribe(ctx, args);
		} catch (error) {
			this.#deps.report(error);
		}
	}
	async #argumentsOf(entry, record) {
		try {
			return await entry.parseArguments(record.arguments);
		} catch (error) {
			const reason = error instanceof Error ? error.message : String(error);
			this.#deps.report(new Error(`webhook subscription ${record.id}: skipped, its stored arguments do not parse: ${reason}`, { cause: error }));
			return;
		}
	}
	#contextOf(record, signal) {
		return makeContext({
			name: record.name,
			subscriptionId: record.id,
			principal: record.principal,
			mode: "webhook",
			signal
		});
	}
	#recover() {
		const now = Date.now();
		if (!recoveryDue(this.#recoveredAt, now)) return;
		this.#recoveredAt = now;
		for (const end of this.#recoveryEnds) {
			if (now - end.startedAt <= this.#strandedAfterMs) continue;
			if (end.rerun !== true) {
				end.rerun = true;
				this.#applyRecoveryEnd(end);
				continue;
			}
			this.#recoveryEnds.delete(end);
			this.#deps.report(/* @__PURE__ */ new Error(`webhook subscription ${end.id}: gave up on a termination that recovery applied, after two attempts made no progress for ${this.#strandedAfterMs} ms`));
		}
		for (const subscribing of this.#subscribing) {
			if (now - subscribing.startedAt <= this.#strandedAfterMs) continue;
			this.#starting.delete(subscribing);
			if (subscribing.abandoned === true) continue;
			subscribing.abandoned = true;
			this.#deps.report(/* @__PURE__ */ new Error(`webhook subscription ${subscribing.id}: gave up on an events/subscribe request unanswered for ${this.#strandedAfterMs} ms`));
			const parked = subscribing.ending === void 0 ? takeTermination(subscribing) : void 0;
			if (parked !== void 0) this.#applyRecoveryEnd({
				id: subscribing.id,
				name: subscribing.name,
				error: parked,
				startedAt: now
			});
		}
		for (const [name, queue] of this.#types) {
			const task = queue.running;
			if (task === void 0 || now - task.progressAt <= this.#strandedAfterMs) continue;
			task.stranded = true;
			task.lost();
			this.#deps.report(/* @__PURE__ */ new Error(`webhook fan-out of '${name}': gave up on ${task.what} that made no progress for ${this.#strandedAfterMs} ms`));
			this.#finish(name, task);
		}
	}
	#applyRecoveryEnd(end) {
		this.#recoveryEnds.add(end);
		end.startedAt = Date.now();
		const answered = () => {
			this.#recoveryEnds.delete(end);
			this.#wake();
		};
		this.#end(end.id, end.name, end.error, answered).catch((error) => this.#deps.report(error)).finally(answered);
	}
	async #deliverPass(pass) {
		const reached = /* @__PURE__ */ new Set();
		for (let attempt = 0; !pass.stranded; attempt++) try {
			for await (const record of this.#deps.store.listByName(pass.entry.name)) {
				if (pass.stranded) return;
				pass.progressAt = Date.now();
				if (reached.has(record.id)) continue;
				reached.add(record.id);
				if (isExpired(record)) {
					this.#later(record.id, () => this.#recheck(record.id));
					continue;
				}
				await this.#deliverTo(record, pass);
			}
			return;
		} catch (error) {
			if (pass.stranded) return;
			const delay = FAN_OUT_RETRY_DELAYS_MS[attempt];
			if (delay === void 0) {
				this.#failedPasses.add(pass.entry.name);
				throw error;
			}
			await new Promise((resolve) => unref(setTimeout(resolve, delay)));
		}
	}
	async #deliverTo(record, pass) {
		const { entry, emits, dropped } = pass;
		const { report } = this.#deps;
		if (dropped) this.#engine.markGap(record, emits[0].previous);
		const watched = this.#watched.get(record.id);
		const args = watched?.args ?? await this.#argumentsOf(entry, record);
		if (args === void 0 || pass.stranded) return;
		const ctx = watched?.ctx ?? this.#contextOf(record, unwatchedSignal());
		for (const { buffered, cursor, previous } of emits) {
			const selected = selectEvent(entry, ctx, args, buffered, report);
			const occurrence = selected === void 0 ? void 0 : await checkedSelection(entry, selected, report);
			if (pass.stranded) return;
			if (occurrence === void 0) this.#engine.advance(record.id, cursor);
			else this.#engine.deliver(record, occurrence, cursor, previous);
			pass.progressAt = Date.now();
		}
	}
	#reportDrop(name, eventId) {
		const drops = this.#drops.get(name) ?? { count: 0 };
		this.#drops.set(name, drops);
		const now = Date.now();
		if (drops.timer === void 0 && (drops.reportedAt === void 0 || now - drops.reportedAt >= DROP_REPORT_INTERVAL_MS)) {
			drops.reportedAt = now;
			this.#deps.report(/* @__PURE__ */ new Error(`webhook fan-out of '${name}': dropped event ${eventId}, past the ${MAX_HELD_MESSAGES} emits waiting for one store listing`));
			return;
		}
		drops.count += 1;
		drops.latest = eventId;
		drops.timer ??= unref(setTimeout(() => this.#reportDrops(name, drops), drops.reportedAt + DROP_REPORT_INTERVAL_MS - now));
	}
	#reportDrops(name, drops) {
		const { count, latest } = drops;
		drops.timer = void 0;
		drops.reportedAt = Date.now();
		drops.count = 0;
		drops.latest = void 0;
		this.#deps.report(/* @__PURE__ */ new Error(`webhook fan-out of '${name}': dropped ${count} more ${count === 1 ? "event" : "events"} since the last report, the latest ${latest}`));
	}
	#send(record, batch, seed) {
		for (const event of batch.events) this.#engine.deliver(record, event, event.cursor ?? null, seed);
	}
	#schedule(watched, more = false) {
		if (!more) {
			watched.checkTimer = unref(setTimeout(() => void this.#check(watched), Math.min(this.#deps.checkIntervalMs, MAX_TIMER_DELAY_MS)));
			return;
		}
		this.#engine.whenIdle(watched.id, () => {
			if (this.#watched.get(watched.id) !== watched) return;
			watched.checkTimer = unref(setTimeout(() => void this.#check(watched), 0));
		});
	}
	async #check(watched) {
		const { id, entry } = watched;
		const from = watched.position;
		let more = false;
		try {
			const record = await this.#deps.store.get(id);
			if (this.#watched.get(id) !== watched) return;
			if (record === void 0 || isExpired(record)) this.#later(id, () => this.#recheck(id));
			else {
				const maxAgeMs = maxAgeSince(watched.floor);
				const ctx = makeContext({
					...watched.ctx,
					maxEvents: DEFAULT_MAX_EVENTS,
					maxAgeMs
				});
				const result = await entry.definition.check(ctx, watched.args, from);
				const start = watched.fromNow === true && result.cursor !== null;
				watched.fromNow = false;
				const batch = start ? {
					cursor: result.cursor,
					truncated: false,
					events: [],
					position: result.cursor
				} : await checkedBatch(entry, from, result, maxAgeMs, this.#deps.report);
				if (this.#watched.get(id) !== watched) return;
				this.#send(record, batch, from);
				if (batch.events.length === 0) this.#engine.advance(id, batch.position);
				if (batch.truncated && watched.skipping !== true) this.#engine.sendGap(record, batch.cursor);
				watched.position = batch.position;
				more = pagesOn(batch, from);
				watched.skipping = batch.truncated && more;
			}
		} catch (error) {
			if (this.#watched.get(id) !== watched) return;
			if (error instanceof EventsError && TERMINAL_KINDS.has(error.kind)) {
				this.#end(id, entry.name, error).catch((error_) => {
					this.#deps.report(error_);
					if (this.#watched.get(id) === watched) this.#schedule(watched);
				});
				return;
			}
			this.#deps.report(error);
		}
		this.#schedule(watched, more);
	}
};

//#endregion
//#region src/ext/events/extension.ts
const NAMED_EVENT_METHODS = [
	_modelcontextprotocol_core_ext_events.EVENTS_POLL_METHOD,
	_modelcontextprotocol_core_ext_events.EVENTS_STREAM_METHOD,
	_modelcontextprotocol_core_ext_events.EVENTS_SUBSCRIBE_METHOD,
	_modelcontextprotocol_core_ext_events.EVENTS_UNSUBSCRIBE_METHOD
];
const DURATION_OPTIONS = ["pollSubscriptionTtlMs", "checkIntervalMs"];
const WIRE_DURATION_OPTIONS = [
	"webhookTtlMs",
	"heartbeatMs",
	"defaultNextPollMs"
];
const DEFAULT_EMIT_BUFFER_MAX_AGE_MS = 6e5;
const DEFAULT_EMIT_BUFFER_MAX_EVENTS = 1e4;
const DEFAULT_POLL_SUBSCRIPTION_TTL_MS = 3e5;
const DEFAULT_NEXT_POLL_MS = 3e4;
const DEFAULT_HEARTBEAT_MS = 3e4;
const DEFAULT_CHECK_INTERVAL_MS = 5e3;
const DEFAULT_MAX_SUBSCRIPTIONS = 1024;
const MAX_RETRY_DELAY_MS = 2 ** 31 - 1;
function assertPositive(name, value) {
	if (value !== void 0 && !(typeof value === "number" && Number.isFinite(value) && value > 0)) throw new TypeError(`${name} must be a positive finite number (got ${String(value)})`);
}
function assertCount(name, value) {
	if (value !== void 0 && !(typeof value === "number" && Number.isInteger(value) && value > 0)) throw new TypeError(`${name} must be a positive integer (got ${String(value)})`);
}
function assertRetryDelays(value) {
	if (value === void 0) return;
	if (!(Array.isArray(value) && [...value].every((delay) => typeof delay === "number" && Number.isInteger(delay) && delay >= 1 && delay <= MAX_RETRY_DELAY_MS))) throw new TypeError(`webhookRetryDelaysMs must be an array of whole numbers from 1 to ${MAX_RETRY_DELAY_MS}`);
}
function isEventBody(body) {
	if (new TextEncoder().encode(body).byteLength > MAX_BODY_BYTES) return false;
	let parsed;
	try {
		parsed = JSON.parse(body);
	} catch {
		return false;
	}
	return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) && typeof parsed.eventId === "string";
}
function assertRedelivery(value) {
	const redelivery = value;
	if (!(typeof redelivery === "object" && redelivery !== null && typeof redelivery.subscriptionId === "string" && typeof redelivery.webhookId === "string" && typeof redelivery.body === "string" && typeof redelivery.createdAt === "number" && typeof redelivery.delayMs === "number" && Number.isInteger(redelivery.attempts) && redelivery.attempts >= 1)) throw new TypeError("a redelivery has a string subscriptionId, webhookId and body, a number createdAt and delayMs, and attempts a whole number from 1");
	if (!isEventBody(redelivery.body)) throw new TypeError(`a redelivery body is a JSON object with a string eventId, of at most ${MAX_BODY_BYTES} bytes`);
}
function assertOrigin(origin) {
	let parsed;
	try {
		parsed = new URL(origin).origin;
	} catch {
		parsed = void 0;
	}
	if (parsed !== origin) throw new TypeError(`trustedOrigins entries must be exact origins such as "http://127.0.0.1:9000" (got ${JSON.stringify(origin)})`);
}
function assertPollTiming(pollSubscriptionTtlMs, defaultNextPollMs) {
	if (defaultNextPollMs !== void 0 && defaultNextPollMs > Math.floor(pollSubscriptionTtlMs / 2)) throw new TypeError(`defaultNextPollMs (${defaultNextPollMs}) must be at most half of pollSubscriptionTtlMs (${pollSubscriptionTtlMs})`);
}
function assertWebhookOptions(options) {
	if (options.webhookTtlMs === void 0 !== (options.webhookSender === void 0)) throw new TypeError("set webhookTtlMs and webhookSender together, or neither");
	if (options.webhookTtlMs !== void 0 && options.getPrincipal === void 0) throw new TypeError("webhook delivery needs getPrincipal: set it with webhookTtlMs and webhookSender");
}
function assertKind(name, definition) {
	const hasCheck = definition.check !== void 0;
	const emitOnlyFields = definition.match !== void 0 || definition.transform !== void 0 || definition.replay !== void 0;
	if (definition.emitOnly === true ? hasCheck : !hasCheck || emitOnlyFields) throw new TypeError(`event '${name}': pass check(), or emitOnly: true and call emit() on the returned handle`);
}
function defaultOnerror(error) {
	console.warn(`[mcp-sdk] events: ${error.message}`);
}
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
var EventsExtension = class {
	id = _modelcontextprotocol_core_ext_events.EVENTS_EXTENSION_ID;
	#registry = new EventRegistry();
	#sources = [];
	#trustedOrigins;
	#webhookEnabled;
	#onerror;
	#buffer;
	#validator;
	#poll;
	#push;
	#webhooks;
	#fanOuts = [];
	#restarts = [];
	#generation = 1;
	/** Throws `TypeError` for an invalid option, including webhook options set only in part. */
	constructor(options = {}) {
		assertWebhookOptions(options);
		for (const name of DURATION_OPTIONS) assertPositive(name, options[name]);
		for (const name of WIRE_DURATION_OPTIONS) assertCount(name, options[name]);
		assertCount("maxSubscriptions", options.maxSubscriptions);
		assertPositive("emitBuffer.maxAgeMs", options.emitBuffer?.maxAgeMs);
		assertCount("emitBuffer.maxEvents", options.emitBuffer?.maxEvents);
		assertRetryDelays(options.webhookRetryDelaysMs);
		const pollSubscriptionTtlMs = options.pollSubscriptionTtlMs ?? DEFAULT_POLL_SUBSCRIPTION_TTL_MS;
		assertPollTiming(pollSubscriptionTtlMs, options.defaultNextPollMs);
		for (const origin of options.trustedOrigins ?? []) assertOrigin(origin);
		this.#trustedOrigins = new Set(options.trustedOrigins);
		this.#webhookEnabled = options.webhookTtlMs !== void 0;
		this.#onerror = options.onerror ?? defaultOnerror;
		this.#buffer = new EmitBuffer({
			maxAgeMs: options.emitBuffer?.maxAgeMs ?? DEFAULT_EMIT_BUFFER_MAX_AGE_MS,
			maxEvents: options.emitBuffer?.maxEvents ?? DEFAULT_EMIT_BUFFER_MAX_EVENTS
		});
		this.#validator = new SubscriptionValidator({
			registry: this.#registry,
			webhookEnabled: this.#webhookEnabled,
			getPrincipal: options.getPrincipal,
			maxSubscriptions: options.maxSubscriptions ?? DEFAULT_MAX_SUBSCRIPTIONS,
			subscriptionCount: () => this.#poll.size + this.#push.size + (this.#webhooks?.size ?? 0),
			principalSubscriptionCount: (principal) => this.#poll.countOf(principal) + this.#push.countOf(principal) + (this.#webhooks?.countOf(principal) ?? 0)
		});
		this.#poll = new PollSource({
			validator: this.#validator,
			buffer: this.#buffer,
			pollSubscriptionTtlMs,
			defaultNextPollMs: options.defaultNextPollMs ?? DEFAULT_NEXT_POLL_MS,
			report: (error) => this.#report(error)
		});
		this.#push = new StreamSet({
			validator: this.#validator,
			buffer: this.#buffer,
			heartbeatMs: options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS,
			checkIntervalMs: options.checkIntervalMs ?? DEFAULT_CHECK_INTERVAL_MS,
			report: (error) => this.#report(error)
		});
		const { webhookTtlMs, webhookSender } = options;
		const webhooks = webhookTtlMs === void 0 || webhookSender === void 0 ? void 0 : new WebhookSubscriptions({
			validator: this.#validator,
			registry: this.#registry,
			buffer: this.#buffer,
			sender: webhookSender,
			store: options.webhookStore ?? new InMemoryWebhookSubscriptionStore(),
			trustedOrigins: this.#trustedOrigins,
			webhookTtlMs,
			checkIntervalMs: options.checkIntervalMs ?? DEFAULT_CHECK_INTERVAL_MS,
			retryDelaysMs: [...options.webhookRetryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS],
			retryQueue: options.webhookRetryQueue,
			report: (error) => this.#report(error)
		});
		this.#webhooks = webhooks;
		this.#sources.push(this.#poll, this.#push);
		this.#fanOuts.push((name, buffered, { cursor }) => this.#push.fanOut(name, buffered, cursor));
		if (webhooks !== void 0) {
			this.#sources.push(webhooks);
			this.#fanOuts.push((name, buffered, positions) => webhooks.fanOut(name, buffered, positions));
		}
		this.#restarts.push(() => this.#buffer.clear(), () => this.#poll.clear(), () => this.#push.closeAll(), () => this.#webhooks?.clear());
		installTestHook(this, {
			generation: () => this.#generation,
			restart: () => {
				this.#generation += 1;
				for (const clear of this.#restarts) clear();
			},
			state: () => ({
				trustedOrigins: [...this.#trustedOrigins],
				emitBuffer: this.#buffer.sizes(),
				pollLeases: this.#poll.size,
				pushStreams: this.#push.size,
				webhookSubscriptions: this.#webhooks?.delivering ?? 0,
				webhookExpiryTimers: this.#webhooks?.watching ?? 0
			}),
			addTrustedOrigin: (origin) => {
				assertOrigin(origin);
				this.#trustedOrigins.add(origin);
			},
			addSource: (source) => {
				this.#sources.push(source);
			},
			addFanOut: (fanOut) => {
				this.#fanOuts.push(fanOut);
			},
			strandAfter: (ms) => this.#webhooks?.strandAfter(ms)
		});
	}
	/**
	* Serves these event types on a server that lists this extension in
	* `extensions`: the server calls it once, while it is constructed, and
	* advertises the extension as `{}`. A legacy `initialize` result does not
	* advertise Events, and a server serving an earlier revision than
	* `2026-07-28` answers well-formed `events/*` requests with `-32601`.
	*/
	setup(ctx) {
		const server = ctx.mcp.server;
		ctx.setRequestHandler(_modelcontextprotocol_core_ext_events.EVENTS_LIST_METHOD, { params: _modelcontextprotocol_core_ext_events.ListEventsRequestParamsSchema }, (_params, requestCtx) => this.#modernOnly(server, () => this.#list(requestCtx)));
		ctx.setRequestHandler(_modelcontextprotocol_core_ext_events.EVENTS_POLL_METHOD, { params: _modelcontextprotocol_core_ext_events.PollEventsRequestParamsSchema }, (params, requestCtx) => this.#modernOnly(server, () => this.#poll.handlePoll(params, requestCtx)));
		ctx.setRequestHandler(_modelcontextprotocol_core_ext_events.EVENTS_STREAM_METHOD, { params: _modelcontextprotocol_core_ext_events.StreamEventsRequestParamsSchema }, (params, requestCtx) => this.#modernOnly(server, () => this.#push.open(params, requestCtx, require_modernOnlyExtensions.perRequestFlowOf(server.transport))));
		ctx.setRequestHandler(_modelcontextprotocol_core_ext_events.EVENTS_SUBSCRIBE_METHOD, { params: _modelcontextprotocol_core_ext_events.SubscribeEventsRequestParamsSchema }, (params, requestCtx) => this.#modernOnly(server, () => this.#webhooks === void 0 ? this.#refuseWebhook(params, requestCtx) : this.#webhooks.subscribe(params, requestCtx)));
		ctx.setRequestHandler(_modelcontextprotocol_core_ext_events.EVENTS_UNSUBSCRIBE_METHOD, { params: _modelcontextprotocol_core_ext_events.UnsubscribeEventsRequestParamsSchema }, (params, requestCtx) => this.#modernOnly(server, () => this.#webhooks === void 0 ? this.#refuseWebhook(params, requestCtx) : this.#webhooks.unsubscribe(params, requestCtx)));
		for (const method of NAMED_EVENT_METHODS) ctx.use(method, (request, requestCtx, next) => {
			assertRequestLength(request, requestCtx);
			return next(request, requestCtx);
		});
		require_modernOnlyExtensions.markModernOnlyExtension(server, _modelcontextprotocol_core_ext_events.EVENTS_EXTENSION_ID);
		require_streamingMethods.markStreamingMethod(server, _modelcontextprotocol_core_ext_events.EVENTS_STREAM_METHOD);
		require_streamingMethods.registerParamHeaderSource(ctx.mcp, NAMED_EVENT_METHODS, (name) => this.#registry.get(name)?.inputJson);
	}
	registerEvent(name, definition) {
		assertKind(name, definition);
		if (deliveryModes(definition.delivery, this.#webhookEnabled).length === 0) throw new TypeError(`event '${name}': delivery turns off every mode this server offers`);
		const previous = this.#registry.get(name);
		let current = this.#registry.register(name, definition);
		this.#checkHeaders(current);
		if (previous !== void 0) {
			this.#buffer.drop(name);
			const feature = changedSchema(previous, current);
			this.#terminateLater(name, new EventsError("unsupported", `Event type ${feature} changed`, {
				feature,
				reason: "schema_changed"
			}));
		}
		const assertCurrent = () => {
			if (this.#registry.get(name) !== current) throw new Error(`event '${name}': this handle's registration was removed or replaced`);
		};
		const handle = {
			name,
			update: (changes) => {
				assertCurrent();
				const previous$1 = current;
				current = this.#registry.update(current, changes);
				this.#push.update(previous$1, current);
				this.#webhooks?.update(previous$1, current);
				if (changes.inputSchema !== void 0) this.#checkHeaders(current);
			},
			remove: () => {
				if (this.#registry.get(name) !== current) return;
				this.#registry.remove(name);
				this.#buffer.drop(name);
				this.#terminateLater(name, new EventsError("notFound", "Event type removed", { kind: "event" }));
			},
			terminate: (error, options) => this.#terminate(name, error, options?.subscriptionId)
		};
		if (definition.emitOnly !== true) return handle;
		return {
			...handle,
			emit: async (input) => {
				assertCurrent();
				await this.#emit(current, input);
			}
		};
	}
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
	async settled(options) {
		const signal = options?.signal;
		if (signal?.aborted === true) throw signal.reason;
		await untilAborted(this.#webhooks?.settled(signal) ?? Promise.resolve(), signal);
	}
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
	async redeliver(redelivery) {
		if (this.#webhooks === void 0) throw new TypeError("webhook delivery is not configured");
		assertRedelivery(redelivery);
		await this.#webhooks.redeliver(redelivery);
	}
	#modernOnly(server, serve) {
		assertModernServer(server);
		return serve();
	}
	async #refuseWebhook(params, ctx) {
		await this.#validator.validate("webhook", params, ctx);
		throw new TypeError("webhook mode is off, yet validate() accepted a webhook request");
	}
	async #list(ctx) {
		const webhook = this.#webhookEnabled && await this.#validator.principalOf(ctx) !== null;
		return { events: this.#registry.list().map((entry) => this.#describe(entry, webhook)).filter((descriptor) => descriptor.delivery.length > 0) };
	}
	#describe(entry, webhook) {
		const { description, _meta } = entry.definition;
		return {
			name: entry.name,
			...description === void 0 ? {} : { description },
			delivery: entry.modes(webhook),
			inputSchema: entry.inputJson,
			payloadSchema: entry.payloadJson,
			..._meta === void 0 ? {} : { _meta }
		};
	}
	#checkHeaders(entry) {
		const scan = require_src.scanXMcpHeaderDeclarations(entry.inputJson);
		if (scan.valid) return;
		this.#report(/* @__PURE__ */ new Error(`event '${entry.name}' carries an invalid x-mcp-header declaration and will be excluded by conforming Streamable HTTP clients: ${scan.reason}`));
	}
	async #emit(entry, input) {
		const occurrence = await toOccurrence(entry, input, (error) => this.#report(error));
		if (occurrence === void 0) return;
		const buffered = { occurrence };
		const previous = this.#buffer.append(entry.name, buffered);
		const positions = entry.replay ? {
			cursor: this.#buffer.head(entry.name),
			previous
		} : {
			cursor: null,
			previous: null
		};
		await Promise.all(this.#fanOuts.map(async (fanOut) => {
			try {
				await fanOut(entry.name, buffered, positions);
			} catch (error) {
				this.#report(error);
			}
		}));
	}
	async #terminate(name, error, subscriptionId) {
		await Promise.all(this.#sources.map((source) => source.terminate(name, error, subscriptionId)));
	}
	#terminateLater(name, error) {
		this.#terminate(name, error, void 0).catch((error_) => this.#report(error_));
	}
	#report(error) {
		try {
			this.#onerror(error instanceof Error ? error : new Error(String(error)));
		} catch {}
	}
};

//#endregion
Object.defineProperty(exports, 'DELIVERY_ERROR_CATEGORIES', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.DELIVERY_ERROR_CATEGORIES;
  }
});
Object.defineProperty(exports, 'DELIVERY_MODES', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.DELIVERY_MODES;
  }
});
Object.defineProperty(exports, 'EVENTS_ACTIVE_NOTIFICATION', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_ACTIVE_NOTIFICATION;
  }
});
Object.defineProperty(exports, 'EVENTS_ERROR_NOTIFICATION', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_ERROR_NOTIFICATION;
  }
});
Object.defineProperty(exports, 'EVENTS_EVENT_NOTIFICATION', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_EVENT_NOTIFICATION;
  }
});
Object.defineProperty(exports, 'EVENTS_EXTENSION_ID', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_EXTENSION_ID;
  }
});
Object.defineProperty(exports, 'EVENTS_HEARTBEAT_NOTIFICATION', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_HEARTBEAT_NOTIFICATION;
  }
});
Object.defineProperty(exports, 'EVENTS_LIST_METHOD', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_LIST_METHOD;
  }
});
Object.defineProperty(exports, 'EVENTS_POLL_METHOD', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_POLL_METHOD;
  }
});
Object.defineProperty(exports, 'EVENTS_STREAM_METHOD', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_STREAM_METHOD;
  }
});
Object.defineProperty(exports, 'EVENTS_SUBSCRIBE_METHOD', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_SUBSCRIBE_METHOD;
  }
});
Object.defineProperty(exports, 'EVENTS_TERMINATED_NOTIFICATION', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_TERMINATED_NOTIFICATION;
  }
});
Object.defineProperty(exports, 'EVENTS_UNSUBSCRIBE_METHOD', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.EVENTS_UNSUBSCRIBE_METHOD;
  }
});
exports.EventsError = EventsError;
exports.EventsExtension = EventsExtension;
exports.InMemoryWebhookSubscriptionStore = InMemoryWebhookSubscriptionStore;
Object.defineProperty(exports, 'WEBHOOK_SUBSCRIPTION_ID_HEADER', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_events.WEBHOOK_SUBSCRIPTION_ID_HEADER;
  }
});
//# sourceMappingURL=index.cjs.map
const require_chunk = require('../../chunk-Bnu9O96Y.cjs');
let node_dns = require("node:dns");
node_dns = require_chunk.__toESM(node_dns);
let node_http = require("node:http");
node_http = require_chunk.__toESM(node_http);
let node_https = require("node:https");
node_https = require_chunk.__toESM(node_https);
let node_net = require("node:net");
node_net = require_chunk.__toESM(node_net);
let node_os = require("node:os");
node_os = require_chunk.__toESM(node_os);

//#region src/ext/events/specialAddresses.ts
const OCTET = String.raw`(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)`;
const IPV4 = new RegExp(String.raw`^${OCTET}\.${OCTET}\.${OCTET}\.${OCTET}$`);
const HEX_GROUP = /^[\da-f]{1,4}$/i;
function blockOf(cidr, bits, parse) {
	const [address = "", length = ""] = cidr.split("/");
	const shift = bits - BigInt(length);
	return {
		prefix: parse(address) >> shift,
		shift
	};
}
function within(address, blocks) {
	return blocks.some(({ prefix, shift }) => address >> shift === prefix);
}
function parseIpv4(text) {
	const octets = IPV4.exec(text)?.slice(1);
	if (octets === void 0) return void 0;
	let value = 0n;
	for (const octet of octets) value = value << 8n | BigInt(octet);
	return value;
}
function groupsOf(part, last) {
	if (part === "") return [];
	const pieces = part.split(":");
	const groups = [];
	for (const [index, piece] of pieces.entries()) {
		if (HEX_GROUP.test(piece)) {
			groups.push(Number.parseInt(piece, 16));
			continue;
		}
		const ipv4 = last && index === pieces.length - 1 ? parseIpv4(piece) : void 0;
		if (ipv4 === void 0) return void 0;
		groups.push(Number(ipv4 >> 16n), Number(ipv4 & 65535n));
	}
	return groups;
}
function parseIpv6(text) {
	const halves = text.split("%", 1)[0].split("::");
	if (halves.length > 2) return void 0;
	const head = groupsOf(halves[0], halves.length === 1);
	const tail = halves.length === 2 ? groupsOf(halves[1], true) : [];
	if (head === void 0 || tail === void 0) return void 0;
	const zeros = 8 - head.length - tail.length;
	if (halves.length === 1 ? zeros !== 0 : zeros < 1) return void 0;
	let value = 0n;
	for (const group of [
		...head,
		...Array.from({ length: halves.length === 2 ? zeros : 0 }, () => 0),
		...tail
	]) value = value << 16n | BigInt(group);
	return value;
}
const IPV4_SPECIAL = [
	"0.0.0.0/8",
	"10.0.0.0/8",
	"100.64.0.0/10",
	"127.0.0.0/8",
	"169.254.0.0/16",
	"172.16.0.0/12",
	"192.0.0.0/24",
	"192.0.2.0/24",
	"192.88.99.0/24",
	"192.168.0.0/16",
	"198.18.0.0/15",
	"198.51.100.0/24",
	"203.0.113.0/24",
	"224.0.0.0/4",
	"240.0.0.0/4"
].map((cidr) => blockOf(cidr, 32n, parseIpv4));
const IPV6_SPECIAL = [
	"::/128",
	"::1/128",
	"64:ff9b:1::/48",
	"100::/64",
	"100:0:0:1::/64",
	"2001::/23",
	"2001:db8::/32",
	"2002::/16",
	"3fff::/20",
	"5f00::/16",
	"fc00::/7",
	"fe80::/10",
	"ff00::/8"
].map((cidr) => blockOf(cidr, 128n, parseIpv6));
const EMBEDS_IPV4 = [
	"::/96",
	"::ffff:0:0/96",
	"64:ff9b::/96"
].map((cidr) => blockOf(cidr, 128n, parseIpv6));
function isSpecialPurposeAddress(ip) {
	const ipv4 = parseIpv4(ip);
	if (ipv4 !== void 0) return within(ipv4, IPV4_SPECIAL);
	const ipv6 = parseIpv6(ip);
	if (ipv6 === void 0) return true;
	if (within(ipv6, EMBEDS_IPV4)) return within(ipv6 & 4294967295n, IPV4_SPECIAL);
	return within(ipv6, IPV6_SPECIAL);
}

//#endregion
//#region src/ext/events/node.ts
const TIMEOUT_MS = 5e3;
const RESOLVE_TIMEOUT_MS = 1e3;
const RESOLVE_TRIES = 2;
const MAX_RESPONSE_BYTES = 65536;
const REFUSED = { error: "connection_refused" };
const TLS_FAILURE_CODE = /CERT|UNABLE_TO_VERIFY|INVALID_CA|SELF_SIGNED|DEPTH_ZERO|^ERR_SSL_|^ERR_TLS_|^EPROTO$/;
const LINK_LOCAL = /^fe[89ab][\da-f]:|^169\.254\./i;
/**
* The default {@linkcode WebhookSender} for Node.js, hardened against
* server-side request forgery. Unless the URL's origin is in `trustedOrigins`,
* it requires `https`, resolves the host's A and AAAA records at every send
* (with a DNS query, not `getaddrinfo`, so `/etc/hosts` does not apply),
* refuses with `connection_refused` when any resolved address is in an IANA
* special-purpose range (loopback, private, link-local and the like), and
* connects only to the addresses it checked, which Node tries in turn (only
* those of a family the host has an interface address of that is neither
* loopback nor link-local, unless that leaves none or the host's interfaces
* cannot be read), with the URL's host name
* in the `Host` header and TLS SNI. It follows no redirects (a 3xx answer is
* returned as it is), gives up after 5 seconds with `{ error: 'timeout' }`,
* and reads at most 64 KiB of the response body.
*
* Experimental: Events (SEP-3415) is new; this API may change in a minor release.
*
* @experimental
*/
function nodeWebhookSender() {
	return send;
}
async function send(request) {
	const url = URL.canParse(request.url) ? new URL(request.url) : void 0;
	if (url === void 0 || !(url.protocol === "https:" || request.trusted && url.protocol === "http:")) return REFUSED;
	if (request.signal.aborted) return REFUSED;
	const deadline = new AbortController();
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		deadline.abort();
	}, TIMEOUT_MS);
	const stop = () => deadline.abort();
	request.signal.addEventListener("abort", stop, { once: true });
	try {
		let lookup;
		if (!request.trusted) {
			const addresses = await resolve(hostnameOf(url), deadline.signal);
			deadline.signal.throwIfAborted();
			if (addresses.length === 0 || addresses.some(({ address }) => isSpecialPurposeAddress(address))) return REFUSED;
			lookup = pinnedTo(addresses);
		}
		return await post(url, request, lookup, deadline.signal);
	} catch (error) {
		return timedOut ? { error: "timeout" } : failureOf(error);
	} finally {
		clearTimeout(timer);
		request.signal.removeEventListener("abort", stop);
	}
}
function post(url, request, lookup, signal) {
	return new Promise((resolve$1, reject) => {
		signal.throwIfAborted();
		const onResponse = (response) => {
			const chunks = [];
			let size = 0;
			const answer = () => resolve$1({
				status: response.statusCode,
				body: Buffer.concat(chunks).toString("utf8", 0, MAX_RESPONSE_BYTES)
			});
			response.on("data", (chunk) => {
				chunks.push(chunk);
				size += chunk.byteLength;
				if (size < MAX_RESPONSE_BYTES) return;
				answer();
				outgoing.destroy();
			});
			response.on("end", answer);
			response.on("error", reject);
		};
		const options = {
			method: "POST",
			headers: request.headers,
			agent: false,
			...lookup && { lookup }
		};
		const outgoing = url.protocol === "https:" ? node_https.default.request(url, options, onResponse) : node_http.default.request(url, options, onResponse);
		outgoing.on("error", reject);
		signal.addEventListener("abort", () => {
			reject(signal.reason);
			outgoing.destroy();
		}, { once: true });
		outgoing.end(request.body);
	});
}
async function resolve(hostname, signal) {
	const family = node_net.default.isIP(hostname);
	if (family !== 0) return [{
		address: hostname,
		family
	}];
	const resolver = new node_dns.default.promises.Resolver({
		timeout: RESOLVE_TIMEOUT_MS,
		tries: RESOLVE_TRIES
	});
	const cancel = () => resolver.cancel();
	signal.addEventListener("abort", cancel, { once: true });
	try {
		const [v4, v6] = await Promise.allSettled([resolver.resolve4(hostname), resolver.resolve6(hostname)]);
		if (v4.status === "rejected" && v6.status === "rejected") throw v4.reason;
		return [...v4.status === "fulfilled" ? v4.value.map((address) => ({
			address,
			family: 4
		})) : [], ...v6.status === "fulfilled" ? v6.value.map((address) => ({
			address,
			family: 6
		})) : []];
	} finally {
		signal.removeEventListener("abort", cancel);
	}
}
function hostnameOf(url) {
	return url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname;
}
function pinnedTo(addresses) {
	return (hostname, options, callback) => {
		const family = options.family === "IPv4" ? 4 : options.family === "IPv6" ? 6 : options.family;
		const asked = family === 4 || family === 6 ? addresses.filter((address) => address.family === family) : addresses;
		const answers = ((options.hints ?? 0) & node_dns.default.ADDRCONFIG) === 0 ? asked : configured(asked);
		const [first] = answers;
		if (first === void 0) callback(Object.assign(/* @__PURE__ */ new Error(`getaddrinfo ENOTFOUND ${hostname}`), {
			code: "ENOTFOUND",
			hostname
		}), []);
		else if (options.all) callback(null, [...answers]);
		else callback(null, first.address, first.family);
	};
}
function configured(addresses) {
	let interfaces;
	try {
		interfaces = node_os.default.networkInterfaces();
	} catch {
		return addresses;
	}
	const families = /* @__PURE__ */ new Set();
	for (const entries of Object.values(interfaces)) for (const entry of entries ?? []) if (!entry.internal && !LINK_LOCAL.test(entry.address)) families.add(entry.family === "IPv6" ? 6 : 4);
	const kept = addresses.filter((address) => families.has(address.family));
	return kept.length === 0 ? addresses : kept;
}
function failureOf(error) {
	const code = error?.code;
	return typeof code === "string" && TLS_FAILURE_CODE.test(code) ? { error: "tls_error" } : REFUSED;
}

//#endregion
exports.nodeWebhookSender = nodeWebhookSender;
//# sourceMappingURL=node.cjs.map
import "../../index-Bw6eohQt.mjs";
import { m as WebhookSender } from "../../types-CbxTyp2x.mjs";

//#region src/ext/events/node.d.ts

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
declare function nodeWebhookSender(): WebhookSender;
//#endregion
export { nodeWebhookSender };
//# sourceMappingURL=node.d.mts.map
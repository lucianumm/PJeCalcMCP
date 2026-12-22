import { $n as ListRootsRequest, F as Protocol, Fn as JSONObject, Gr as RequestMethod, I as ProtocolOptions, Jr as Resource, Jt as CreateMessageResult, Kt as CreateMessageRequestParamsBase, M as InferHandlerResult, N as NotificationOptions, Nt as ClientCapabilities, On as InputRequiredResult, Ot as CallToolResult, Qn as ListResourcesResult, R as RequestMiddleware, Rr as ReadResourceResult, St as AuthInfo, Ui as ToolExecution, V as ServerContext, Vi as ToolAnnotations, W as Transport, Wt as CreateMessageRequest, Yt as CreateMessageResultWithTools, _r as NotificationMethod, cn as EmptyResult, d as CacheableResultMethod, er as ListRootsResult, fi as ServerCapabilities, fn as GetPromptResult, gt as StandardSchemaV1, i as Variables, in as ElicitResult, k as BaseContext, l as CacheHint, lr as MessageExtraInfo, or as LoggingMessageNotification, qt as CreateMessageRequestParamsWithTools, r as UriTemplate, ri as Result, rn as ElicitRequestURLParams, ti as ResourceUpdatedNotification, tn as ElicitRequestFormParams, vn as Icon, vt as StandardSchemaWithJSON, xn as Implementation, yt as SdkLogger, z as RequestOptions, zn as JSONRPCRequest } from "./index-Bj7RoF1X.cjs";
import { i as jsonSchemaValidator } from "./types-DqnfobZI.cjs";
import * as z from "zod/v4";

//#region src/server/scopeChallenge.d.ts
/** OAuth scopes to request before handling an MCP request. */
interface ScopeChallenge {
  /** The exact, complete scope set to include in the challenge. Each scope must satisfy the OAuth `scope-token` grammar. */
  scopes: readonly [string, ...string[]];
  /** Optional human-readable detail satisfying the RFC 6750 `error-description` grammar. */
  errorDescription?: string;
}
/** Determines whether an MCP request needs an OAuth scope challenge. */
type ScopeChallengeHandler = (context: {
  request: JSONRPCRequest;
  authInfo?: AuthInfo;
}) => ScopeChallenge | undefined | Promise<ScopeChallenge | undefined>;
/**
 * Creates a handler that requires every supplied scope exactly.
 *
 * Requests without authentication are left to the server's authentication gate.
 */
declare function requireScopes(...scopes: readonly [string, ...string[]]): ScopeChallengeHandler;
//#endregion
//#region src/server/server.d.ts
type ServerOptions = ProtocolOptions & {
  /**
   * Capabilities to advertise as being supported by this server.
   *
   * Note: per the MCP spec, a server that declares a capability MUST respond to that
   * capability's requests (e.g. `tools/list` for `tools`) — potentially with an empty
   * result — rather than with a "Method not found" error. {@linkcode server/mcp.McpServer | McpServer}
   * handles this automatically for capabilities declared here; when using the low-level
   * {@linkcode Server} directly, you are responsible for registering a request handler for
   * every capability you declare.
   */
  capabilities?: ServerCapabilities;
  /**
   * Optional instructions describing how to use the server and its features.
   */
  instructions?: string;
  /**
   * JSON Schema validator for elicitation response validation.
   *
   * The validator is used to validate user input returned from elicitation
   * requests against the requested schema.
   *
   * @default Runtime-selected validator (AJV-backed on Node.js, `@cfworker/json-schema`-backed on browser/workerd runtimes)
   */
  jsonSchemaValidator?: jsonSchemaValidator;
  /**
   * Cache hints for the cacheable results of the 2026-07-28 protocol
   * revision (`ttlMs` / `cacheScope`), keyed by operation. The cacheable
   * operations are `tools/list`, `prompts/list`, `resources/list`,
   * `resources/templates/list`, `resources/read` and `server/discover`. The
   * hint is used when the result for that operation does not provide its own
   * cache fields — most useful for the list results and `server/discover`,
   * which the SDK builds itself. A hint registered with an individual
   * resource (`registerResource(..., { cacheHint })`) takes precedence for
   * that resource's `resources/read` results, field by field: a field the
   * per-resource hint leaves unset still falls back to the per-operation
   * hint configured here.
   *
   * Absent hints (or omitting this option entirely) keep today's behavior:
   * cacheable 2026-07-28 results are emitted with `ttlMs: 0` and
   * `cacheScope: 'private'`. Responses to 2025-era requests are never
   * affected. Invalid values throw a `RangeError` at construction time.
   */
  cacheHints?: Partial<Record<CacheableResultMethod, CacheHint>>;
  /**
   * Multi-round-trip serving knobs. On 2026-era requests the client
   * fulfils `input_required` returns; on 2025-era connections the SDK's
   * legacy shim fulfils them server-side (real server→client requests +
   * handler re-entry), so handlers are written once and serve both eras.
   */
  inputRequired?: {
    /**
     * Handler re-entries per originating request before the shim fails
     * (tools/call: `isError` result; prompts/resources: JSON-RPC error).
     * @default 8
     */
    maxRounds?: number;
    /**
     * Per-leg timeout (ms) for the shim's embedded server→client
     * requests, sent with `resetTimeoutOnProgress: true`. Human-paced —
     * deliberately far above the 60s protocol default.
     * @default 600_000
     */
    roundTimeoutMs?: number;
    /**
     * `false` disables the shim: an `input_required` return on a
     * 2025-era request fails loudly (the pre-shim behavior).
     * @default true
     */
    legacyShim?: boolean;
  };
  /**
   * Multi-round-trip `requestState` integrity hook (protocol revision
   * 2026-07-28).
   */
  requestState?: {
    /**
     * Called on every multi-round-trip request round whose echoed
     * `requestState` is a string (i.e. whenever
     * `ctx.mcpReq.requestState()` would return one), BEFORE the handler
     * runs — including the legacy shim's in-process rounds. Throw or
     * reject to refuse the request: the seam answers with a wire-level
     * `-32602` Invalid Params error whose message is frozen to
     * `"Invalid or expired requestState"` and whose `data.reason` is
     * `'invalid_request_state'` — the thrown reason is surfaced via the
     * server's `onerror` callback only and never reaches the wire.
     *
     * This is the place to put HMAC or AEAD verification of
     * `requestState`. The spec MUST for integrity-protecting state that
     * influences authorization, resource access, or business logic is on
     * the server author (basic/patterns/mrtr, server requirements 4–5);
     * the SDK provides NO default verification —
     * {@linkcode server/requestStateCodec.createRequestStateCodec | createRequestStateCodec}
     * is the SDK-provided HMAC helper whose `verify` drops in here
     * directly. Leaving this option unconfigured keeps the passthrough
     * behavior — `ctx.mcpReq.requestState()` returns the raw wire string,
     * which MUST be treated as attacker-controlled input.
     *
     * The resolved value is LOAD-BEARING: when the hook resolves with a
     * non-`undefined` value — as
     * {@linkcode server/requestStateCodec.RequestStateCodec | RequestStateCodec}`.verify`
     * does (the decoded payload) — the seam hands THAT value to the
     * handler via the typed `ctx.mcpReq.requestState<T>()` accessor, so a
     * codec-using handler reads its verified state with no second decode
     * call. A verifier that is not also the decoder should resolve
     * `undefined` (return nothing) to keep the accessor on the raw wire
     * string — resolving an incidental value (e.g. a boolean
     * verification flag) would replace what the handler reads.
     */
    verify?: (state: string, ctx: ServerContext) => unknown | Promise<unknown>;
  };
};
/**
 * An MCP server on top of a pluggable transport.
 *
 * This server will automatically respond to the initialization flow as initiated from the client.
 *
 * @deprecated Use {@linkcode server/mcp.McpServer | McpServer} instead for the high-level API. Only use `Server` for advanced use cases.
 */
declare class Server extends Protocol<ServerContext> {
  private _serverInfo;
  private _clientCapabilities?;
  private _clientVersion?;
  private _capabilities;
  private _instructions?;
  private _jsonSchemaValidator;
  private _cacheHints?;
  private _requestStateVerify?;
  private _inputRequiredServing;
  private _legacyShim?;
  private _boundFromTransport;
  /** Lazily-built legacy shim; the loop lives in legacyInputRequiredShim.ts behind a narrow host contract. */
  private _legacyInputRequiredShim;
  /**
   * Callback for when initialization has fully completed (i.e., the client has sent an `notifications/initialized` notification).
   */
  oninitialized?: () => void;
  /**
   * Initializes this server with the given name and version information.
   */
  constructor(_serverInfo: Implementation, options?: ServerOptions);
  /** Attaches to the given transport; rejects while this instance is connected to another one. */
  connect(transport: Transport): Promise<void>;
  /**
   * Registers the built-in `logging/setLevel` request handler.
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Remains functional during the deprecation window (at least twelve months).
   * Migrate to stderr logging (STDIO servers) or OpenTelemetry.
   */
  private _registerLoggingHandler;
  protected buildContext(ctx: BaseContext, transportInfo?: MessageExtraInfo): ServerContext;
  private _loggingLevels;
  private readonly LOG_LEVEL_SEVERITY;
  private isMessageIgnored;
  /**
   * Registers new capabilities. This can only be called before connecting to a transport.
   *
   * The new capabilities will be merged with any existing capabilities previously given (e.g., at initialization).
   */
  registerCapabilities(capabilities: ServerCapabilities): void;
  /**
   * Enforces server-side validation for `tools/call` results regardless of how the
   * handler was registered, attaches the configured per-operation cache hint
   * (when one exists) so the 2026-07-28 encode seam can fill `ttlMs`/`cacheScope`
   * for results that do not provide their own, and owns the multi-round-trip
   * seam: on the methods whose 2026-07-28 result vocabulary includes
   * `input_required` (`tools/call`, `prompts/get`, `resources/read`) an
   * input-required return skips result-schema validation and is checked
   * against the served era, the at-least-one rule, and the request's own
   * declared client capabilities; on every other method an input-required
   * return is a server bug and fails loudly. The hint rides a symbol-keyed
   * property that is never serialized, so 2025-era responses are unaffected.
   */
  protected _wrapHandler(method: string, handler: (request: JSONRPCRequest, ctx: ServerContext) => Promise<Result>): (request: JSONRPCRequest, ctx: ServerContext) => Promise<Result>;
  /**
   * Whether this instance is bound to a 2026-07-28-or-later protocol
   * revision. Era is instance state — a serving entry (`createMcpHandler`,
   * `serveStdio`) marks the instance modern at construction; a 2025-era
   * `initialize` handshake binds it legacy. The multi-round-trip seam reads
   * this directly: there is no per-request era consult.
   */
  private _servedModernEra;
  /**
   * Invokes a handler for one of the multi-round-trip methods and applies
   * the input-required seam:
   *
   * - a `UrlElicitationRequiredError` (or any 2025-style server→client
   *   request idiom) escaping the handler on a request served on the
   *   2026-07-28 era fails LOUDLY with a clear steer to
   *   `inputRequired.elicitUrl(...)` — the `-32042` error never reaches the
   *   2026-07-28 wire and the throw is not silently converted. Requests
   *   served on the 2025 era keep today's `-32042` behavior byte-exact (the
   *   error is rethrown unchanged).
   * - an input-required RETURN toward a 2026-07-28 request must satisfy
   *   the at-least-one rule, and every embedded request must be covered by
   *   the capabilities declared on the request's envelope (violations
   *   answer the typed `-32021` error). Toward a 2025-era request the
   *   return is fulfilled by the default-on legacy shim, whose own gate
   *   consults the initialize-declared capabilities and surfaces
   *   violations per family; `inputRequired.legacyShim: false` restores
   *   the pre-shim loud failure.
   */
  private _invokeInputRequiredCapableHandler;
  /**
   * Runs the configured `requestState.verify` hook and returns its
   * resolved value (`undefined` when unconfigured or the hook returns
   * nothing). Deny-on-error: any hook failure answers the frozen `-32602`;
   * the reason goes to `onerror` only.
   */
  private _verifyRequestState;
  /**
   * The per-request resolved client-capabilities view: the request's own
   * `_meta` envelope on the 2026 era; the `initialize`-declared state on a
   * 2025-era connection. Per-request instances that never saw an
   * initialize (stateless legacy) hold nothing, so gates refuse there.
   */
  private _inputRequestCapabilityView;
  /**
   * Guard for the push-style server→client request APIs ({@linkcode createMessage},
   * {@linkcode elicitInput}, {@linkcode listRoots}, {@linkcode ping}) on a
   * modern-era instance: the 2026-07-28 revision has no server→client request
   * channel, so the call fails before any wire traffic with a typed error
   * whose message steers to `inputRequired(...)`. The base era gate would
   * also reject it; this guard runs first to carry the steer.
   */
  private _assertPushApiInServedEra;
  protected assertCapabilityForMethod(method: RequestMethod | string): void;
  protected assertNotificationCapability(method: NotificationMethod | string): void;
  protected assertMiddlewareMethod(method: string): void;
  protected assertRequestHandlerCapability(method: string): void;
  private _oninitialize;
  /**
   * Answers `server/discover` (protocol revision 2026-07-28). `supportedVersions`
   * lists only modern revisions (2025-era versions are negotiated via `initialize`);
   * the capabilities are advertised as-is, listChanged/subscribe bits included
   * (see {@linkcode discoverAdvertisedCapabilities}).
   */
  private _ondiscover;
  /**
   * The identity the 2026-era encode seam stamps into every outbound
   * result's `_meta` under `io.modelcontextprotocol/serverInfo` (spec PR
   * #3002: servers SHOULD identify themselves on every response).
   */
  protected _outboundServerInfo(): Implementation | undefined;
  /**
   * After initialization has completed, this will be populated with the client's reported capabilities.
   *
   * @deprecated Read client identity from the per-request handler context instead: on
   * 2026-07-28 (per-request envelope) requests `ctx.mcpReq.envelope` carries the client's
   * declared capabilities, while on 2025-era connections this accessor keeps returning the
   * `initialize`-scoped value. The accessor remains functional where `createMcpHandler`
   * serves the 2026-07-28 era: it backfills it per request from the validated envelope.
   */
  getClientCapabilities(): ClientCapabilities | undefined;
  /**
   * After initialization has completed, this will be populated with information about the client's name and version.
   *
   * @deprecated Read client identity from the per-request handler context instead: on
   * 2026-07-28 (per-request envelope) requests `ctx.mcpReq.envelope` carries the client's
   * name and version, while on 2025-era connections this accessor keeps returning the
   * `initialize`-scoped value. The accessor remains functional where `createMcpHandler`
   * serves the 2026-07-28 era: it backfills it per request from the validated envelope.
   */
  getClientVersion(): Implementation | undefined;
  /**
   * After initialization has completed, this will be populated with the protocol version negotiated
   * with the client (the version the server responded with during the initialize handshake), or
   * `undefined` before initialization.
   *
   * @deprecated Read the protocol revision from the per-request handler context instead: on
   * 2026-07-28 (per-request envelope) requests `ctx.mcpReq.envelope` names the revision the
   * request was sent for, while on 2025-era connections this accessor keeps returning the
   * `initialize`-negotiated version. The accessor remains functional — instances serving the
   * 2026-07-28 era report that revision.
   */
  getNegotiatedProtocolVersion(): string | undefined;
  /**
   * Project a `tools/call` result through this instance's negotiated wire
   * codec — the era-agnostic SEP-2106 §4.3 TextContent auto-append, plus on
   * the 2025 era the `{result:…}` wrap when `structuredContent` is a
   * non-object value or the advertised `outputSchema` had a non-object root.
   * Identity for object-shaped `structuredContent` on the 2026 era.
   *
   * `McpServer`'s built-in `tools/call` handler routes through this method.
   * Low-level `setRequestHandler('tools/call', …)` authors call it
   * themselves so the projection lives in one place (the codec) and the
   * server-side handler stays era-blind.
   *
   * This is the only codec function exposed on `Server` — the full
   * `WireCodec` is intentionally not part of the public surface.
   */
  projectCallToolResult(result: CallToolResult, advertisedOutputSchema: Readonly<Record<string, unknown>> | undefined): CallToolResult;
  /**
   * Returns the current server capabilities.
   */
  getCapabilities(): ServerCapabilities;
  /**
   * Sends a `ping` request to the connected client.
   *
   * @deprecated The 2026-07-28 protocol removed ping; it throws on a 2026-07-28-era instance.
   * If your factory serves both eras, this only works on the legacy path.
   */
  ping(): Promise<EmptyResult>;
  /**
   * Request LLM sampling from the client (without tools).
   * Returns single content block for backwards compatibility.
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Throws on a 2026-07-28-era request — use {@link index.inputRequired | inputRequired} (multi-round-trip) instead,
   * or migrate to calling LLM provider APIs directly. The 2025 push-style server-to-client
   * request model is replaced by input_required results in the 2026-07-28 protocol. If your
   * factory serves both eras, this only works on the legacy path.
   */
  createMessage(params: CreateMessageRequestParamsBase, options?: RequestOptions): Promise<CreateMessageResult>;
  /**
   * Request LLM sampling from the client with tool support.
   * Returns content that may be a single block or array (for parallel tool calls).
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Throws on a 2026-07-28-era request — use {@link index.inputRequired | inputRequired} (multi-round-trip) instead,
   * or migrate to calling LLM provider APIs directly. The 2025 push-style server-to-client
   * request model is replaced by input_required results in the 2026-07-28 protocol. If your
   * factory serves both eras, this only works on the legacy path.
   */
  createMessage(params: CreateMessageRequestParamsWithTools, options?: RequestOptions): Promise<CreateMessageResultWithTools>;
  /**
   * Request LLM sampling from the client.
   * When tools may or may not be present, returns the union type.
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Throws on a 2026-07-28-era request — use {@link index.inputRequired | inputRequired} (multi-round-trip) instead,
   * or migrate to calling LLM provider APIs directly. The 2025 push-style server-to-client
   * request model is replaced by input_required results in the 2026-07-28 protocol. If your
   * factory serves both eras, this only works on the legacy path.
   */
  createMessage(params: CreateMessageRequest['params'], options?: RequestOptions): Promise<CreateMessageResult | CreateMessageResultWithTools>;
  /**
   * Creates an elicitation request for the given parameters.
   * For backwards compatibility, `mode` may be omitted for form requests and will default to `"form"`.
   * @param params The parameters for the elicitation request.
   * @param options Optional request options.
   * @returns The result of the elicitation request.
   *
   * @deprecated Throws on a 2026-07-28-era request — use {@link index.inputRequired | inputRequired} (multi-round-trip)
   * instead. The 2025 push-style server-to-client request model is replaced by input_required
   * results in the 2026-07-28 protocol. If your factory serves both eras, this only works on the
   * legacy path.
   */
  elicitInput(params: ElicitRequestFormParams | ElicitRequestURLParams, options?: RequestOptions): Promise<ElicitResult>;
  /**
   * The capability-check-free core of {@linkcode elicitInput}. The shim
   * uses it because its gate differs from the public checks: a bare
   * `elicitation: {}` counts as form support (the pre-mode rule), and
   * accepted content passes through unvalidated for parity with the
   * modern client driver (handlers validate via the schema-aware
   * `acceptedContent` overload and can re-ask).
   */
  private _sendElicitationLeg;
  /**
   * Creates a reusable callback that, when invoked, will send a `notifications/elicitation/complete`
   * notification for the specified elicitation ID.
   *
   * The notification (and the `elicitationId` it references) exists only on protocol revision
   * 2025-11-25 — the 2026-07-28 revision removed both. On a connection negotiated at 2026-07-28 the
   * returned callback rejects with a typed local error before anything reaches the transport
   * (the method is not part of that revision's wire registry).
   *
   * @param elicitationId The ID of the elicitation to mark as complete.
   * @param options Optional notification options. Useful when the completion notification should be related to a prior request.
   * @returns A function that emits the completion notification when awaited.
   */
  createElicitationCompletionNotifier(elicitationId: string, options?: NotificationOptions): () => Promise<void>;
  /**
   * Requests the list of roots from the client.
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Throws on a 2026-07-28-era request — use {@link index.inputRequired | inputRequired} (multi-round-trip) instead,
   * or migrate to passing paths via tool parameters, resource URIs, or configuration. The 2025
   * push-style server-to-client request model is replaced by input_required results in the
   * 2026-07-28 protocol. If your factory serves both eras, this only works on the legacy path.
   */
  listRoots(params?: ListRootsRequest['params'], options?: RequestOptions): Promise<ListRootsResult>;
  /**
   * Sends a logging message to the client, if connected.
   * Note: You only need to send the parameters object, not the entire JSON-RPC message.
   * @see {@linkcode LoggingMessageNotification}
   * @param params
   * @param sessionId Optional for stateless transports and backward compatibility.
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Remains functional during the deprecation window (at least twelve months).
   * Migrate to stderr logging (STDIO servers) or OpenTelemetry.
   */
  sendLoggingMessage(params: LoggingMessageNotification['params'], sessionId?: string): Promise<void>;
  sendResourceUpdated(params: ResourceUpdatedNotification['params']): Promise<void>;
  sendResourceListChanged(): Promise<void>;
  sendToolListChanged(): Promise<void>;
  sendPromptListChanged(): Promise<void>;
}
//#endregion
//#region src/server/mcp.d.ts
/**
 * Options for {@linkcode McpServer}: everything {@linkcode ServerOptions} accepts, plus `extensions`, `maxToolInputElements` and `logger`.
 */
type McpServerOptions = ServerOptions & {
  /**
   * Extensions to set up at construction, in order. Each is advertised under
   * `capabilities.extensions[id]` as `{}`, then its `setup` runs with a
   * `ServerExtensionContext`. A duplicate id fails construction before any
   * extension is set up.
   *
   * Experimental: may change in a minor release while the extensions SEPs settle.
   *
   * @experimental
   */
  extensions?: readonly ServerExtension[];
  /**
   * Console-compatible sink for local SDK diagnostics. This does not affect MCP protocol
   * logging (`notifications/message`). Omitted methods discard diagnostics at that level.
   *
   * @default console
   */
  logger?: SdkLogger;
  /**
   * Largest combined number of array elements and object members a single `tools/call` `arguments` payload may contain.
   * A number of at least 1; unset or `Infinity` means no limit.
   */
  maxToolInputElements?: number;
};
/**
 * High-level MCP server that provides a simpler API for working with resources, tools, and prompts.
 * For advanced usage (like sending notifications or setting custom request handlers), use the underlying
 * {@linkcode Server} instance available via the {@linkcode McpServer.server | server} property.
 *
 * @example
 * ```ts source="./mcp.examples.ts#McpServer_basicUsage"
 * const server = new McpServer({
 *     name: 'my-server',
 *     version: '1.0.0'
 * });
 * ```
 */
declare class McpServer {
  /**
   * The underlying {@linkcode Server} instance, useful for advanced operations like sending notifications.
   */
  readonly server: Server;
  private readonly _maxToolInputElements;
  private _registeredResources;
  private _registeredResourceTemplates;
  private _registeredTools;
  private _registeredPrompts;
  /** Per-tool JSON-converted `inputSchema`, filled on first use by `toolInputSchemaJson()`. */
  private _toolInputSchemaJson;
  /**
   * The JSON-serialized `inputSchema` of a registered tool, or `undefined`
   * when no such tool is registered. Used by the HTTP entry's pre-dispatch
   * SEP-2243 `Mcp-Param-*` validation step (which needs the same JSON Schema
   * `tools/list` would emit, before dispatch reaches the handler).
   *
   * @internal
   */
  toolInputSchemaJson(name: string): Record<string, unknown> | undefined;
  constructor(serverInfo: Implementation, options?: McpServerOptions);
  /**
   * Attaches to the given transport, starts it, and starts listening for messages.
   *
   * The `server` object assumes ownership of the {@linkcode Transport}, replacing any callbacks that have already been set, and expects that it is the only user of the {@linkcode Transport} instance going forward.
   *
   * @example
   * ```ts source="./mcp.examples.ts#McpServer_connect_stdio"
   * const server = new McpServer({ name: 'my-server', version: '1.0.0' });
   * const transport = new StdioServerTransport();
   * await server.connect(transport);
   * ```
   */
  connect(transport: Transport): Promise<void>;
  /**
   * Closes the connection.
   */
  close(): Promise<void>;
  /** @internal */
  resolveScopeChallenge: ScopeChallengeHandler;
  private _toolHandlersInitialized;
  private setToolRequestHandlers;
  /**
   * Creates a tool error result.
   *
   * @param errorMessage - The error message.
   * @returns The tool error result.
   */
  private createToolError;
  /**
   * Validates tool input arguments against the tool's input schema.
   */
  private validateToolInput;
  /**
   * Validates tool output against the tool's output schema.
   */
  private validateToolOutput;
  /**
   * Executes a tool handler.
   */
  private executeToolHandler;
  private _completionHandlerInitialized;
  private setCompletionRequestHandler;
  private handlePromptCompletion;
  private handleResourceCompletion;
  private findStaticResource;
  private _resourceHandlersInitialized;
  private setResourceRequestHandlers;
  private _promptHandlersInitialized;
  private setPromptRequestHandlers;
  /**
   * Registers a resource with a config object and callback.
   * For static resources, use a URI string. For dynamic resources, use a {@linkcode ResourceTemplate}.
   *
   * @example
   * ```ts source="./mcp.examples.ts#McpServer_registerResource_static"
   * server.registerResource(
   *     'config',
   *     'config://app',
   *     {
   *         title: 'Application Config',
   *         mimeType: 'text/plain'
   *     },
   *     async uri => ({
   *         contents: [{ uri: uri.href, text: 'App configuration here' }]
   *     })
   * );
   * ```
   */
  registerResource(name: string, uriOrTemplate: string, config: ResourceMetadata & {
    cacheHint?: CacheHint;
    scopeChallenge?: ScopeChallengeHandler;
  }, readCallback: ReadResourceCallback): RegisteredResource;
  registerResource(name: string, uriOrTemplate: ResourceTemplate, config: ResourceMetadata & {
    cacheHint?: CacheHint;
    scopeChallenge?: ScopeChallengeHandler;
  }, readCallback: ReadResourceTemplateCallback): RegisteredResourceTemplate;
  private _createRegisteredResource;
  private _createRegisteredResourceTemplate;
  private _createRegisteredPrompt;
  private _createRegisteredTool;
  /**
   * Registers a tool with a config object and callback.
   *
   * @example
   * ```ts source="./mcp.examples.ts#McpServer_registerTool_basic"
   * server.registerTool(
   *     'calculate-bmi',
   *     {
   *         title: 'BMI Calculator',
   *         description: 'Calculate Body Mass Index',
   *         inputSchema: z.object({
   *             weightKg: z.number(),
   *             heightM: z.number()
   *         }),
   *         outputSchema: z.object({ bmi: z.number() })
   *     },
   *     async ({ weightKg, heightM }) => {
   *         const output = { bmi: weightKg / (heightM * heightM) };
   *         return {
   *             content: [{ type: 'text', text: JSON.stringify(output) }],
   *             structuredContent: output
   *         };
   *     }
   * );
   * ```
   */
  registerTool<OutputArgs extends StandardSchemaWithJSON, InputArgs extends StandardSchemaWithJSON | undefined = undefined>(name: string, config: {
    title?: string;
    description?: string;
    inputSchema?: InputArgs;
    outputSchema?: OutputArgs;
    annotations?: ToolAnnotations;
    icons?: Icon[];
    /** Determines whether this tool call needs an OAuth scope challenge. */
    scopeChallenge?: ScopeChallengeHandler;
    _meta?: Record<string, unknown>;
  }, cb: ToolCallback<InputArgs> | ToolCallback<InputArgs, OutputArgs>): RegisteredTool;
  /** @deprecated Wrap with `z.object({...})` instead. Raw-shape form: `inputSchema`/`outputSchema` may be a plain `{ field: z.string() }` record; it is auto-wrapped with `z.object()`. */
  registerTool<InputArgs extends ZodRawShape, OutputArgs extends ZodRawShape | StandardSchemaWithJSON | undefined = undefined>(name: string, config: {
    title?: string;
    description?: string;
    inputSchema?: InputArgs;
    outputSchema?: OutputArgs;
    annotations?: ToolAnnotations;
    icons?: Icon[];
    scopeChallenge?: ScopeChallengeHandler;
    _meta?: Record<string, unknown>;
  }, cb: LegacyToolCallback<InputArgs> | LegacyToolCallback<InputArgs, OutputArgs>): RegisteredTool;
  /**
   * Registers a prompt with a config object and callback.
   *
   * @example
   * ```ts source="./mcp.examples.ts#McpServer_registerPrompt_basic"
   * server.registerPrompt(
   *     'review-code',
   *     {
   *         title: 'Code Review',
   *         description: 'Review code for best practices',
   *         argsSchema: z.object({ code: z.string() })
   *     },
   *     ({ code }) => ({
   *         messages: [
   *             {
   *                 role: 'user' as const,
   *                 content: {
   *                     type: 'text' as const,
   *                     text: `Please review this code:\n\n${code}`
   *                 }
   *             }
   *         ]
   *     })
   * );
   * ```
   */
  registerPrompt(name: string, config: {
    title?: string;
    description?: string;
    argsSchema?: undefined;
    icons?: Icon[];
    /** Determines whether this prompt retrieval needs an OAuth scope challenge. */
    scopeChallenge?: ScopeChallengeHandler;
    _meta?: Record<string, unknown>;
  }, cb: PromptCallback): RegisteredPrompt;
  registerPrompt<Args extends StandardSchemaWithJSON>(name: string, config: {
    title?: string;
    description?: string;
    argsSchema?: Args;
    icons?: Icon[];
    /** Determines whether this prompt retrieval needs an OAuth scope challenge. */
    scopeChallenge?: ScopeChallengeHandler;
    _meta?: Record<string, unknown>;
  }, cb: PromptCallback<Args>): RegisteredPrompt;
  /** @deprecated Wrap with `z.object({...})` instead. Raw-shape form: `argsSchema` may be a plain `{ field: z.string() }` record; it is auto-wrapped with `z.object()`. */
  registerPrompt<Args extends ZodRawShape>(name: string, config: {
    title?: string;
    description?: string;
    argsSchema?: Args;
    icons?: Icon[];
    scopeChallenge?: ScopeChallengeHandler;
    _meta?: Record<string, unknown>;
  }, cb: LegacyPromptCallback<Args>): RegisteredPrompt;
  /**
   * Checks if the server is connected to a transport.
   * @returns `true` if the server is connected
   */
  isConnected(): boolean;
  /**
   * Sends a logging message to the client, if connected.
   * Note: You only need to send the parameters object, not the entire JSON-RPC message.
   * @see {@linkcode LoggingMessageNotification}
   * @param params
   * @param sessionId Optional for stateless transports and backward compatibility.
   *
   * @example
   * ```ts source="./mcp.examples.ts#McpServer_sendLoggingMessage_basic"
   * await server.sendLoggingMessage({
   *     level: 'info',
   *     data: 'Processing complete'
   * });
   * ```
   *
   * @deprecated Deprecated as of protocol version 2026-07-28 (SEP-2577).
   * Remains functional during the deprecation window (at least twelve months).
   * Migrate to stderr logging (STDIO servers) or OpenTelemetry.
   */
  sendLoggingMessage(params: LoggingMessageNotification['params'], sessionId?: string): Promise<void>;
  /**
   * Sends a resource list changed event to the client, if connected.
   */
  sendResourceListChanged(): void;
  /**
   * Sends a tool list changed event to the client, if connected.
   */
  sendToolListChanged(): void;
  /**
   * Sends a prompt list changed event to the client, if connected.
   */
  sendPromptListChanged(): void;
}
/**
 * A callback to complete one variable within a resource template's URI template.
 */
type CompleteResourceTemplateCallback = (value: string, context?: {
  arguments?: Record<string, string>;
}) => string[] | Promise<string[]>;
/**
 * A resource template combines a URI pattern with optional functionality to enumerate
 * all resources matching that pattern.
 */
declare class ResourceTemplate {
  private _callbacks;
  private _uriTemplate;
  constructor(uriTemplate: string | UriTemplate, _callbacks: {
    /**
     * A callback to list all resources matching this template. This is required to be specified, even if `undefined`, to avoid accidentally forgetting resource listing.
     */
    list: ListResourcesCallback | undefined;
    /**
     * An optional callback to autocomplete variables within the URI template. Useful for clients and users to discover possible values.
     */
    complete?: {
      [variable: string]: CompleteResourceTemplateCallback;
    };
  });
  /**
   * Gets the URI template pattern.
   */
  get uriTemplate(): UriTemplate;
  /**
   * Gets the list callback, if one was provided.
   */
  get listCallback(): ListResourcesCallback | undefined;
  /**
   * Gets the callback for completing a specific URI template variable, if one was provided.
   */
  completeCallback(variable: string): CompleteResourceTemplateCallback | undefined;
}
/**
 * A plain record of Zod field schemas, e.g. `{ name: z.string() }`. Accepted by
 * `registerTool`/`registerPrompt` as a shorthand; auto-wrapped with `z.object()`.
 * Zod schemas only — `z.object()` cannot wrap other Standard Schema libraries.
 */
type ZodRawShape = Record<string, z.ZodType>;
/** Infers the parsed-output type of a {@linkcode ZodRawShape}. */
type InferRawShape<S extends ZodRawShape> = z.infer<z.ZodObject<S>>;
/**
 * The `structuredContent` value a tool handler must return for a given `outputSchema`.
 *
 * The SDK validates the handler's value against `outputSchema` and then sends **that value**
 * (not the parsed result), while `tools/list` advertises the schema's output-side JSON Schema.
 * The value therefore has to satisfy both sides of the schema: it is the schema's output type
 * when that type is also a valid input (the common case, including defaults and coercion), and
 * the intersection of input and output otherwise — so a transforming schema whose output is not
 * a valid input cannot be satisfied by accident. `undefined` is excluded because the runtime
 * treats `structuredContent: undefined` as absent; `null` is kept when the schema allows it.
 * A branded output (Zod `.brand()`) requires a branded value, as brands are meant to.
 * For a schema whose output type is `unknown` this is `unknown`, and the result is not checked
 * at compile time (see {@linkcode ToolResultFor}).
 *
 * @typeParam Output - the tool's `outputSchema`: a Standard Schema or a {@linkcode ZodRawShape}.
 */
type ToolStructuredContent<Output extends StandardSchemaWithJSON | ZodRawShape> = Output extends StandardSchemaWithJSON ? unknown extends StandardSchemaWithJSON.InferOutput<Output> ? unknown : ([StandardSchemaWithJSON.InferOutput<Output>] extends [StandardSchemaWithJSON.InferInput<Output>] ? StandardSchemaWithJSON.InferOutput<Output> : StandardSchemaWithJSON.InferInput<Output> & StandardSchemaWithJSON.InferOutput<Output>) & (NonNullable<unknown> | null) : Output extends ZodRawShape ? [z.output<z.ZodObject<Output>>] extends [z.input<z.ZodObject<Output>>] ? z.output<z.ZodObject<Output>> : z.input<z.ZodObject<Output>> & z.output<z.ZodObject<Output>> : never;
/**
 * The successful result of a tool that declares a typed `outputSchema`: `structuredContent` is
 * required and typed by {@linkcode ToolStructuredContent}.
 *
 * `content` is optional here: when it is omitted, the server sends the JSON of
 * `structuredContent` as a single text block. Supply your own `content` to control what
 * clients that ignore `structuredContent` see.
 */
type ToolResultWithStructuredContent<T> = { [K in keyof CallToolResult as K extends 'content' | 'structuredContent' | 'isError' ? never : K]: CallToolResult[K] } & {
  content?: CallToolResult['content'];
  structuredContent: T;
  isError?: false;
};
/** A tool error result. Exempt from `outputSchema` validation, so `structuredContent` is unconstrained. */
type ToolErrorResult = CallToolResult & {
  isError: true;
};
/**
 * Maps a tool's declared `outputSchema` to the {@link CallToolResult} its handler may return.
 *
 * With a typed `outputSchema`, a successful result must carry matching `structuredContent`
 * ({@linkcode ToolResultWithStructuredContent}); `isError: true` results are unconstrained.
 * Without one, or with one whose output type is `unknown` (such as an untyped
 * `fromJsonSchema(...)`), any {@link CallToolResult} is allowed. A schema typed `S | undefined`
 * also allows any result.
 * Input-required results are added by {@linkcode ToolCallback} and are never constrained.
 *
 * @typeParam Output - the tool's `outputSchema`: a Standard Schema, a {@linkcode ZodRawShape}, or `undefined`.
 */
type ToolResultFor<Output extends StandardSchemaWithJSON | ZodRawShape | undefined> = [Output] extends [StandardSchemaWithJSON | ZodRawShape] ? unknown extends ToolStructuredContent<Output> ? CallToolResult : ToolResultWithStructuredContent<ToolStructuredContent<Output>> | ToolErrorResult : CallToolResult;
/** {@linkcode ToolCallback} variant used when `inputSchema` is a {@linkcode ZodRawShape}. */
type LegacyToolCallback<Args extends ZodRawShape | undefined, Output extends StandardSchemaWithJSON | ZodRawShape | undefined = undefined> = Args extends ZodRawShape ? (args: InferRawShape<Args>, ctx: ServerContext) => ToolResultFor<Output> | InputRequiredResult | Promise<ToolResultFor<Output> | InputRequiredResult> : (ctx: ServerContext) => ToolResultFor<Output> | InputRequiredResult | Promise<ToolResultFor<Output> | InputRequiredResult>;
/** {@linkcode PromptCallback} variant used when `argsSchema` is a {@linkcode ZodRawShape}. */
type LegacyPromptCallback<Args extends ZodRawShape | undefined> = Args extends ZodRawShape ? (args: InferRawShape<Args>, ctx: ServerContext) => GetPromptResult | InputRequiredResult | Promise<GetPromptResult | InputRequiredResult> : (ctx: ServerContext) => GetPromptResult | InputRequiredResult | Promise<GetPromptResult | InputRequiredResult>;
type BaseToolCallback<SendResultT extends Result, Ctx extends ServerContext, Args extends StandardSchemaWithJSON | undefined> = Args extends StandardSchemaWithJSON ? (args: StandardSchemaWithJSON.InferOutput<Args>, ctx: Ctx) => SendResultT | Promise<SendResultT> : (ctx: Ctx) => SendResultT | Promise<SendResultT>;
/**
 * Callback for a tool handler registered with {@linkcode McpServer.registerTool}.
 *
 * Pass the tool's `outputSchema` type as `Output` to check a successful result's
 * `structuredContent` at compile time (see {@linkcode ToolResultFor}). Without it, any tool
 * result is accepted. Runtime validation runs either way.
 */
type ToolCallback<Args extends StandardSchemaWithJSON | undefined = undefined, Output extends StandardSchemaWithJSON | ZodRawShape | undefined = undefined> = BaseToolCallback<ToolResultFor<Output> | InputRequiredResult, ServerContext, Args>;
/**
 * Tool handler callback type.
 */
type AnyToolHandler<Args extends StandardSchemaWithJSON | undefined = undefined> = ToolCallback<Args>;
/**
 * Internal executor type that encapsulates handler invocation with proper types.
 */
type ToolExecutor = (args: unknown, ctx: ServerContext) => Promise<CallToolResult | InputRequiredResult>;
type RegisteredTool = {
  title?: string;
  description?: string;
  inputSchema?: StandardSchemaWithJSON;
  outputSchema?: StandardSchemaWithJSON;
  /**
   * @hidden
   * The converted JSON Schema of `outputSchema`, memoised on first use (and on
   * `update({outputSchema})`) so the `tools/call` handler passes the SAME advertised schema
   * `tools/list` emits to the wire codec's `projectCallToolResult` — the SEP-2106 `{result:…}`
   * wrap predicate follows the schema's root, never the runtime value shape. `undefined` when
   * no `outputSchema` is registered or its conversion threw (see {@link convertOutputSchemaJson}).
   */
  outputSchemaJson?: Record<string, unknown>;
  annotations?: ToolAnnotations;
  icons?: Icon[];
  execution?: ToolExecution;
  scopeChallenge?: ScopeChallengeHandler;
  _meta?: Record<string, unknown>;
  handler: AnyToolHandler<StandardSchemaWithJSON | undefined>;
  /** @hidden */
  executor: ToolExecutor;
  enabled: boolean;
  enable(): void;
  disable(): void;
  update(updates: {
    name?: string | null;
    title?: string;
    description?: string;
    paramsSchema?: StandardSchemaWithJSON;
    outputSchema?: StandardSchemaWithJSON;
    annotations?: ToolAnnotations;
    icons?: Icon[];
    scopeChallenge?: ScopeChallengeHandler | null;
    _meta?: Record<string, unknown>;
    callback?: BaseToolCallback<CallToolResult | ToolResultWithStructuredContent<unknown> | InputRequiredResult, ServerContext, StandardSchemaWithJSON>;
    enabled?: boolean;
  }): void;
  remove(): void;
};
/**
 * Additional, optional information for annotating a resource.
 */
type ResourceMetadata = Omit<Resource, 'uri' | 'name'>;
/**
 * Callback to list all resources matching a given template.
 */
type ListResourcesCallback = (ctx: ServerContext) => ListResourcesResult | Promise<ListResourcesResult>;
/**
 * Callback to read a resource at a given URI.
 */
type ReadResourceCallback = (uri: URL, ctx: ServerContext) => ReadResourceResult | InputRequiredResult | Promise<ReadResourceResult | InputRequiredResult>;
type RegisteredResource = {
  name: string;
  title?: string;
  metadata?: ResourceMetadata;
  /** Cache hint applied to this resource's `resources/read` results on the 2026-07-28 revision. */
  cacheHint?: CacheHint;
  scopeChallenge?: ScopeChallengeHandler;
  readCallback: ReadResourceCallback;
  enabled: boolean;
  enable(): void;
  disable(): void;
  update(updates: {
    name?: string;
    title?: string;
    uri?: string | null;
    metadata?: ResourceMetadata;
    scopeChallenge?: ScopeChallengeHandler | null;
    callback?: ReadResourceCallback;
    enabled?: boolean;
  }): void;
  remove(): void;
};
/**
 * Callback to read a resource at a given URI, following a filled-in URI template.
 */
type ReadResourceTemplateCallback = (uri: URL, variables: Variables, ctx: ServerContext) => ReadResourceResult | InputRequiredResult | Promise<ReadResourceResult | InputRequiredResult>;
type RegisteredResourceTemplate = {
  resourceTemplate: ResourceTemplate;
  title?: string;
  metadata?: ResourceMetadata;
  /** Cache hint applied to this template's `resources/read` results on the 2026-07-28 revision. */
  cacheHint?: CacheHint;
  scopeChallenge?: ScopeChallengeHandler;
  readCallback: ReadResourceTemplateCallback;
  enabled: boolean;
  enable(): void;
  disable(): void;
  update(updates: {
    name?: string | null;
    title?: string;
    template?: ResourceTemplate;
    metadata?: ResourceMetadata;
    scopeChallenge?: ScopeChallengeHandler | null;
    callback?: ReadResourceTemplateCallback;
    enabled?: boolean;
  }): void;
  remove(): void;
};
type PromptCallback<Args extends StandardSchemaWithJSON | undefined = undefined> = Args extends StandardSchemaWithJSON ? (args: StandardSchemaWithJSON.InferOutput<Args>, ctx: ServerContext) => GetPromptResult | InputRequiredResult | Promise<GetPromptResult | InputRequiredResult> : (ctx: ServerContext) => GetPromptResult | InputRequiredResult | Promise<GetPromptResult | InputRequiredResult>;
/**
 * Internal handler type that encapsulates parsing and callback invocation.
 * This allows type-safe handling without runtime type assertions.
 */
type PromptHandler = (args: Record<string, unknown> | undefined, ctx: ServerContext) => Promise<GetPromptResult | InputRequiredResult>;
type RegisteredPrompt = {
  title?: string;
  description?: string;
  argsSchema?: StandardSchemaWithJSON;
  icons?: Icon[];
  scopeChallenge?: ScopeChallengeHandler;
  _meta?: Record<string, unknown>;
  /** @hidden */
  handler: PromptHandler;
  enabled: boolean;
  enable(): void;
  disable(): void;
  update<Args extends StandardSchemaWithJSON>(updates: {
    name?: string | null;
    title?: string;
    description?: string;
    argsSchema?: Args;
    icons?: Icon[];
    scopeChallenge?: ScopeChallengeHandler | null;
    _meta?: Record<string, unknown>;
    callback?: PromptCallback<Args>;
    enabled?: boolean;
  }): void;
  remove(): void;
};
//#endregion
//#region src/server/extension.d.ts
/**
 * A server extension: protocol behaviour outside the core specification,
 * such as the `io.modelcontextprotocol/tasks` extension or a vendor feature,
 * passed to the server at construction.
 *
 * ```ts
 * const server = new McpServer(info, { extensions: [tasks, skills] });
 * ```
 *
 * What is both required and declarative sits on the object: the `id`.
 * Everything else happens in `setup`, which runs once while the server is
 * constructed: optional declarations first (`ctx.capability`, `ctx.require`),
 * then custom request handlers, middleware on spec methods, and anything
 * registered on the `McpServer` itself, such as resources and tools.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface ServerExtension {
  /**
   * The extension identifier, prefix-qualified (`io.modelcontextprotocol/tasks`,
   * `com.example/feature-flags`). Advertised as the key under
   * `capabilities.extensions`, and unique per server.
   */
  readonly id: string;
  /**
   * Adds the extension to the server. Called once, at construction, in
   * `extensions` order. It may be async: the setups after it wait for it,
   * and `connect` waits for all of them and rejects if one fails.
   */
  setup(ctx: ServerExtensionContext): void | Promise<void>;
}
/**
 * What a {@linkcode ServerExtension}'s `setup` receives.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface ServerExtensionContext {
  /** The server the extension is set up on: `registerTool`, `registerResource`, `ResourceTemplate`. */
  readonly mcp: McpServer;
  /**
   * Sets what the server advertises under `capabilities.extensions[id]`.
   * Without a call, the server advertises `{}`. The entry belongs to the
   * extension: setting it anywhere else throws.
   */
  capability(settings: JSONObject): void;
  /**
   * Declares that this extension needs another extension, by id. Throws,
   * naming both, when the server doesn't install it, which fails the
   * constructor, or `connect` from or after an async `setup`. The full list is known before any `setup` runs, so an
   * extension listed after this one counts. For behaviour that is merely
   * optional, check in code instead and carry on without it.
   */
  require(extensionId: `${string}/${string}`): void;
  /**
   * Middleware around whatever handler serves `method`, a request this server
   * receives, including a core method or another extension's: it may answer,
   * transform or refuse. Throws a `TypeError` for a method it could never wrap. Runs
   * outside middleware the application adds with `mcp.server.use`, and
   * inside middleware from extensions earlier in `extensions`. See
   * `Protocol.use` for how middleware composes.
   */
  use(method: RequestMethod | (string & {}), middleware: RequestMiddleware<ServerContext>): void;
  /**
   * Registers the handler for a custom request method, like
   * `Server.setRequestHandler` with schemas, but checked: throws when `name`
   * is a core request (wrap those with `use` instead) or notification, or when a handler
   * already serves it, such as another extension's.
   */
  setRequestHandler<P extends StandardSchemaV1, R extends StandardSchemaV1 | undefined = undefined>(name: string, schemas: {
    params: P;
    result?: R;
  }, handler: (params: StandardSchemaV1.InferOutput<P>, ctx: ServerContext) => InferHandlerResult<R> | Promise<InferHandlerResult<R>>): void;
}
//#endregion
export { Server as C, requireScopes as D, ScopeChallengeHandler as E, ToolStructuredContent as S, ScopeChallenge as T, ResourceTemplate as _, CompleteResourceTemplateCallback as a, ToolResultFor as b, McpServerOptions as c, ReadResourceTemplateCallback as d, RegisteredPrompt as f, ResourceMetadata as g, RegisteredTool as h, BaseToolCallback as i, PromptCallback as l, RegisteredResourceTemplate as m, ServerExtensionContext as n, ListResourcesCallback as o, RegisteredResource as p, AnyToolHandler as r, McpServer as s, ServerExtension as t, ReadResourceCallback as u, ToolCallback as v, ServerOptions as w, ToolResultWithStructuredContent as x, ToolErrorResult as y };
//# sourceMappingURL=extension-DG5hso9S.d.cts.map
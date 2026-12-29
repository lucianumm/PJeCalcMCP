const require_chunk = require('../../chunk-Bnu9O96Y.cjs');
const require_src = require('../../src-DKH-cFD5.cjs');
let _modelcontextprotocol_core_ext_tasks = require("@modelcontextprotocol/core/ext/tasks");
let _modelcontextprotocol_core_internal = require("@modelcontextprotocol/core/internal");

//#region src/ext/tasks/inMemoryStore.ts
const TERMINAL = new Set([
	"completed",
	"failed",
	"cancelled"
]);
const MAX_TIMEOUT_MS = 2147483647;
/**
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
var InMemoryTaskStore = class {
	#tasks = /* @__PURE__ */ new Map();
	#createTaskId;
	#now;
	constructor(options) {
		this.#createTaskId = options?.createTaskId ?? (() => crypto.randomUUID());
		this.#now = options?.now ?? (() => Date.now());
	}
	/** Clears every timer and forgets every task. For tests and shutdown. */
	close() {
		for (const record of this.#tasks.values()) {
			if (record.ttlTimer !== void 0) clearTimeout(record.ttlTimer);
			record.abort.abort(/* @__PURE__ */ new Error(`Task "${record.taskId}" was dropped: the store closed`));
		}
		this.#tasks.clear();
	}
	async create(params) {
		if (params.ttlMs !== null && (!Number.isSafeInteger(params.ttlMs) || params.ttlMs < 0)) throw new RangeError(`ttlMs must be a non-negative integer or null, got ${params.ttlMs}`);
		if (params.pollIntervalMs !== void 0 && (!Number.isSafeInteger(params.pollIntervalMs) || params.pollIntervalMs < 0)) throw new RangeError(`pollIntervalMs must be a non-negative integer, got ${params.pollIntervalMs}`);
		const now = this.#now();
		const record = {
			taskId: this.#createTaskId(),
			...params.principal !== void 0 && { principal: params.principal },
			...params.context !== void 0 && { context: params.context },
			...params.clientCapabilities !== void 0 && { clientCapabilities: params.clientCapabilities },
			status: "working",
			createdAt: now,
			lastUpdatedAt: now,
			ttlMs: params.ttlMs,
			...params.pollIntervalMs !== void 0 && { pollIntervalMs: params.pollIntervalMs },
			usedInputKeys: /* @__PURE__ */ new Set(),
			abort: new AbortController()
		};
		if (record.ttlMs !== null) this.#schedulePurge(record, record.ttlMs);
		this.#tasks.set(record.taskId, record);
		return this.#snapshot(record);
	}
	async get(taskId, access) {
		const record = this.#lookup(taskId, access);
		return record === void 0 ? void 0 : this.#detailed(record);
	}
	async update(taskId, inputResponses, access) {
		const record = this.#lookup(taskId, access);
		if (record === void 0) return false;
		const pending = record.pendingInput;
		if (pending === void 0 || TERMINAL.has(record.status)) return true;
		const accepted = {};
		for (const [key, response] of Object.entries(inputResponses)) {
			if (!Object.hasOwn(pending.requests, key) || Object.hasOwn(pending.responses, key)) continue;
			const method = pending.requests[key].method;
			const outcome = require_src.codecForVersion(require_src.MODERN_WIRE_REVISION).validateInputResponse(method, response);
			if (!outcome.ok && outcome.reason === "invalid") throw new require_src.ProtocolError(require_src.ProtocolErrorCode.InvalidParams, `inputResponses["${key}"] is not a valid ${method} result`);
			accepted[key] = response;
		}
		Object.assign(pending.responses, accepted);
		this.#touch(record);
		if (Object.keys(pending.requests).every((key) => Object.hasOwn(pending.responses, key))) {
			record.pendingInput = void 0;
			record.status = "working";
			pending.resolve(pending.responses);
		}
		return true;
	}
	async cancel(taskId, access) {
		const record = this.#lookup(taskId, access);
		if (record === void 0) return false;
		if (TERMINAL.has(record.status)) return true;
		record.status = "cancelled";
		record.pendingInput = void 0;
		this.#touch(record);
		record.abort.abort(/* @__PURE__ */ new Error(`Task "${taskId}" was cancelled`));
		return true;
	}
	/** The context recorded at creation, for the server's execution to pick the work up. */
	context(taskId) {
		return this.#tasks.get(taskId)?.context;
	}
	/** The writer handle for a task the store holds. Throws for an unknown task. */
	handle(taskId) {
		const record = this.#tasks.get(taskId);
		if (record === void 0) throw new Error(`Task "${taskId}" not found`);
		const live = () => {
			const current = this.#tasks.get(taskId);
			return current === void 0 || TERMINAL.has(current.status) ? void 0 : current;
		};
		return {
			taskId,
			signal: record.abort.signal,
			status: async (message) => {
				const current = live();
				if (current === void 0) return;
				current.statusMessage = message;
				this.#touch(current);
			},
			requireInput: (requests) => {
				const current = live();
				if (current === void 0) return Promise.reject(/* @__PURE__ */ new Error(`Task "${taskId}" is no longer running`));
				if (Object.keys(requests).length === 0) return Promise.resolve({});
				if (current.pendingInput !== void 0) return Promise.reject(/* @__PURE__ */ new Error(`Task "${taskId}" is already waiting for input`));
				const reused = Object.keys(requests).find((key) => current.usedInputKeys.has(key));
				if (reused !== void 0) return Promise.reject(/* @__PURE__ */ new Error(`Task "${taskId}" already used the input request key "${reused}"; keys are unique per task`));
				if (current.clientCapabilities !== void 0) for (const [key, request] of Object.entries(requests)) {
					const required = require_src.requiredClientCapabilitiesForInputRequest(request);
					if (required !== void 0 && require_src.missingClientCapabilities(required, current.clientCapabilities) !== void 0) return Promise.reject(/* @__PURE__ */ new Error(`Task "${taskId}" cannot request input "${key}" (${request.method}): the client did not declare the capability for it`));
				}
				return new Promise((resolve, reject) => {
					const signal = current.abort.signal;
					const onAbort = () => reject(signal.reason);
					signal.addEventListener("abort", onAbort, { once: true });
					current.pendingInput = {
						requests,
						responses: {},
						resolve: (responses) => {
							signal.removeEventListener("abort", onAbort);
							resolve(responses);
						},
						reject: (error) => {
							signal.removeEventListener("abort", onAbort);
							reject(error);
						}
					};
					for (const key of Object.keys(requests)) current.usedInputKeys.add(key);
					current.status = "input_required";
					this.#touch(current);
				});
			},
			complete: async (result) => {
				const current = live();
				if (current === void 0) return;
				current.status = "completed";
				current.result = result;
				this.#settlePendingInput(current);
				this.#touch(current);
			},
			fail: async (error) => {
				const current = live();
				if (current === void 0) return;
				current.status = "failed";
				current.error = {
					code: error.code,
					message: error.message,
					...error.data !== void 0 && { data: error.data }
				};
				current.statusMessage = error.message;
				this.#settlePendingInput(current);
				this.#touch(current);
			}
		};
	}
	#lookup(taskId, access) {
		const record = this.#tasks.get(taskId);
		if (record === void 0) return void 0;
		if (record.principal !== void 0 && record.principal !== access?.principal) return void 0;
		return record;
	}
	#settlePendingInput(record) {
		const pending = record.pendingInput;
		record.pendingInput = void 0;
		pending?.reject(/* @__PURE__ */ new Error(`Task "${record.taskId}" settled while waiting for input`));
	}
	#touch(record) {
		record.lastUpdatedAt = this.#now();
	}
	#schedulePurge(record, remainingMs) {
		const delay = Math.min(remainingMs, MAX_TIMEOUT_MS);
		record.ttlTimer = setTimeout(() => remainingMs > delay ? this.#schedulePurge(record, remainingMs - delay) : this.#purge(record), delay);
		record.ttlTimer.unref?.();
	}
	#purge(record) {
		record.abort.abort(/* @__PURE__ */ new Error(`Task "${record.taskId}" expired`));
		this.#tasks.delete(record.taskId);
	}
	#snapshot(record) {
		return {
			taskId: record.taskId,
			status: record.status,
			...record.statusMessage !== void 0 && { statusMessage: record.statusMessage },
			createdAt: new Date(record.createdAt).toISOString(),
			lastUpdatedAt: new Date(record.lastUpdatedAt).toISOString(),
			ttlMs: record.ttlMs,
			...record.pollIntervalMs !== void 0 && { pollIntervalMs: record.pollIntervalMs }
		};
	}
	#detailed(record) {
		const base = this.#snapshot(record);
		switch (record.status) {
			case "working": return {
				...base,
				status: "working"
			};
			case "input_required": {
				const pending = record.pendingInput;
				const inputRequests = {};
				for (const [key, request] of Object.entries(pending?.requests ?? {})) if (!Object.hasOwn(pending?.responses ?? {}, key)) inputRequests[key] = request;
				return {
					...base,
					status: "input_required",
					inputRequests
				};
			}
			case "completed": return {
				...base,
				status: "completed",
				result: record.result ?? { content: [] }
			};
			case "failed": return {
				...base,
				status: "failed",
				error: record.error ?? {
					code: -32603,
					message: "Task failed"
				}
			};
			case "cancelled": return {
				...base,
				status: "cancelled"
			};
		}
	}
};

//#endregion
//#region src/ext/tasks/tasksExtension.ts
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
/**
* Whether this request's `_meta` envelope declared the tasks extension.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const declaresTasksExtension = (ctx) => {
	const extensions = declaredClientCapabilities(ctx).extensions;
	return isRecord(extensions) && Object.hasOwn(extensions, _modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID);
};
/** The client capabilities this request's `_meta` envelope declared; `{}` when it declared none. */
const declaredClientCapabilities = (ctx) => {
	const capabilities = ctx.mcpReq.envelope?.[_modelcontextprotocol_core_internal.CLIENT_CAPABILITIES_META_KEY];
	return isRecord(capabilities) ? capabilities : {};
};
const requireTasksExtension = (ctx, what) => {
	if (declaresTasksExtension(ctx)) return;
	if (ctx.mcpReq.envelope === void 0) throw new require_src.MissingRequiredClientCapabilityError({ requiredCapabilities: { extensions: { [_modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID]: {} } } }, `${what} requires a 2026-07-28 request that declares the "${_modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID}" extension; it is not served on 2025-11-25`);
	throw new require_src.MissingRequiredClientCapabilityError({ requiredCapabilities: { extensions: { [_modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID]: {} } } }, `${what} requires the request to declare the "${_modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID}" extension capability`);
};
/** The default principal: the OAuth client id, with the token subject when the verifier exposes one. */
const defaultTaskPrincipal = (ctx) => {
	const authInfo = ctx.http?.authInfo;
	if (authInfo === void 0) return void 0;
	const subject = authInfo.extra?.["sub"];
	return typeof subject === "string" || typeof subject === "number" ? JSON.stringify([authInfo.clientId, subject]) : authInfo.clientId;
};
const requireModernRequest = (ctx) => {
	if (ctx.mcpReq.envelope === void 0) throw new require_src.ProtocolError(require_src.ProtocolErrorCode.MethodNotFound, "Method not found");
};
const notFound = () => {
	throw new require_src.ProtocolError(require_src.ProtocolErrorCode.InvalidParams, "Task not found");
};
/**
* `tasks/update` params as the HANDLER sees them. `inputResponses` is a
* reserved multi-round-trip name on the 2026-07-28 revision: the protocol
* layer lifts it out of every client request's params before dispatch and
* surfaces it at `ctx.mcpReq.inputResponses`. The wire schema
* (`UpdateTaskParamsSchema`) keeps the field required; here it is optional
* and read back from the context.
*/
const UpdateTaskHandlerParamsSchema = _modelcontextprotocol_core_ext_tasks.GetTaskParamsSchema.extend({ inputResponses: _modelcontextprotocol_core_ext_tasks.InputResponsesSchema.optional() });
/**
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
var TasksExtension = class {
	id = _modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID;
	store;
	#defaultTtlMs;
	#defaultPollIntervalMs;
	#principal;
	constructor(store, options) {
		this.store = store;
		this.#principal = options?.principal ?? defaultTaskPrincipal;
		this.#defaultTtlMs = options?.defaultTtlMs === void 0 ? 864e5 : options.defaultTtlMs;
		this.#defaultPollIntervalMs = options?.defaultPollIntervalMs ?? 5e3;
	}
	/**
	* Creates a task for the current `tools/call` and returns the handle the
	* tool handler answers with. Refuses (`-32021`) when the request did not
	* declare the extension; binds the task to the request's principal when
	* the transport knows one, and records the client capabilities the
	* request declared, which bound the input the task may ask for.
	*/
	async create(ctx, options) {
		requireTasksExtension(ctx, "This tool call executes as a task and");
		const principal = this.#principal(ctx);
		return {
			resultType: "task",
			...await this.store.create({
				ttlMs: options?.ttlMs === void 0 ? this.#defaultTtlMs : options.ttlMs,
				pollIntervalMs: options?.pollIntervalMs ?? this.#defaultPollIntervalMs,
				...principal !== void 0 && { principal },
				...options?.context !== void 0 && { context: options.context },
				clientCapabilities: declaredClientCapabilities(ctx)
			})
		};
	}
	/**
	* Registers the extension's methods and its `tools/call` middleware. The
	* server calls this for each entry in `extensions`.
	*
	* Experimental: may change in a minor release while the extensions SEPs settle.
	*
	* @experimental
	*/
	setup(ctx) {
		ctx.setRequestHandler("tasks/get", { params: _modelcontextprotocol_core_ext_tasks.GetTaskParamsSchema }, async (params, requestCtx) => {
			requireModernRequest(requestCtx);
			requireTasksExtension(requestCtx, "tasks/get");
			const task = await this.store.get(params.taskId, { principal: this.#principal(requestCtx) });
			if (task === void 0) return notFound();
			if (task.status !== "completed") return {
				resultType: "complete",
				...task
			};
			return {
				resultType: "complete",
				...task,
				result: {
					resultType: "complete",
					...task.result
				}
			};
		});
		ctx.setRequestHandler("tasks/update", { params: UpdateTaskHandlerParamsSchema }, async (params, requestCtx) => {
			requireModernRequest(requestCtx);
			requireTasksExtension(requestCtx, "tasks/update");
			const dropped = requestCtx.mcpReq.droppedInputResponseKeys ?? [];
			if (dropped.length > 0) throw new require_src.ProtocolError(require_src.ProtocolErrorCode.InvalidParams, `inputResponses entries must be bare results; refused: ${dropped.join(", ")}`);
			const inputResponses = requestCtx.mcpReq.inputResponses ?? params.inputResponses;
			if (inputResponses === void 0) throw new require_src.ProtocolError(require_src.ProtocolErrorCode.InvalidParams, "tasks/update requires inputResponses");
			if (!await this.store.update(params.taskId, inputResponses, { principal: this.#principal(requestCtx) })) return notFound();
			return { resultType: "complete" };
		});
		ctx.setRequestHandler("tasks/cancel", { params: _modelcontextprotocol_core_ext_tasks.CancelTaskParamsSchema }, async (params, requestCtx) => {
			requireModernRequest(requestCtx);
			requireTasksExtension(requestCtx, "tasks/cancel");
			if (!await this.store.cancel(params.taskId, { principal: this.#principal(requestCtx) })) return notFound();
			return { resultType: "complete" };
		});
		ctx.use("tools/call", async (request, requestCtx, next) => {
			const result = await next(request, requestCtx);
			const handle = result;
			if (handle.resultType !== "task") return result;
			try {
				requireTasksExtension(requestCtx, `Tool "${String(request.params?.name)}" executes as a task and`);
			} catch (error) {
				if (typeof handle.taskId === "string") await this.store.cancel(handle.taskId, { principal: this.#principal(requestCtx) }).catch(() => false);
				throw error;
			}
			return result;
		});
	}
};

//#endregion
exports.InMemoryTaskStore = InMemoryTaskStore;
Object.defineProperty(exports, 'TASKS_EXTENSION_ID', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_tasks.TASKS_EXTENSION_ID;
  }
});
Object.defineProperty(exports, 'TASK_STATUSES', {
  enumerable: true,
  get: function () {
    return _modelcontextprotocol_core_ext_tasks.TASK_STATUSES;
  }
});
exports.TasksExtension = TasksExtension;
exports.declaresTasksExtension = declaresTasksExtension;
//# sourceMappingURL=index.cjs.map
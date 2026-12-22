import { An as InputResponses, Dn as InputRequests, En as InputRequest, Nt as ClientCapabilities, Ot as CallToolResult, V as ServerContext, kn as InputResponse } from "../../index-Bj7RoF1X.cjs";
import { n as ServerExtensionContext, t as ServerExtension } from "../../extension-DG5hso9S.cjs";
import { CancelTaskParams, CancelTaskRequest, CancelTaskResult, CancelledTask, CompletedTask, CreateTaskResult, CreateTaskResult as CreateTaskResult$1, DetailedTask, DetailedTask as DetailedTask$1, FailedTask, GetTaskParams, GetTaskRequest, GetTaskResult, InputRequiredTask, TASKS_EXTENSION_ID, TASK_STATUSES, Task, Task as Task$1, TaskInputRequest, TaskInputRequests, TaskInputResponse, TaskInputResponses, TaskStatus, TasksExtensionCapability, UpdateTaskParams, UpdateTaskRequest, UpdateTaskResult, WorkingTask } from "@modelcontextprotocol/core/ext/tasks";

//#region src/ext/tasks/store.d.ts

/**
 * What `TasksExtension.create` asks a store to durably create.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface CreateTaskParams {
  /** Retention from creation, ms; `null` = unlimited. */
  ttlMs: number | null;
  /** Suggested client polling interval, ms; omitted = no hint on the task. */
  pollIntervalMs?: number;
  /**
   * Auth binding: the principal of the creating request, from
   * `TasksExtensionOptions.principal` (by default the OAuth client id plus
   * the token subject), when there is one. Stores MUST refuse `tasks/*` access from
   * a different principal (fail closed, no existence leak) and MAY ignore
   * it when absent.
   */
  principal?: string;
  /**
   * Free-form, store-defined. The originating tool name and arguments, a
   * workflow id — whatever the server's execution needs to find or start
   * the work. Opaque to the SDK.
   */
  context?: Record<string, unknown>;
  /** The client capabilities the creating request declared; the task may only request input they cover. */
  clientCapabilities?: ClientCapabilities;
}
/**
 * The caller identity presented on a `tasks/*` request.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface TaskAccess {
  principal?: string;
}
/**
 * A task store. Engine selection is configuration: the extension and the
 * tool handlers that create tasks are byte-identical across stores.
 *
 * - `create` MUST NOT resolve before a subsequent `get(taskId)` would succeed
 *   (durable creation, a Tasks extension rule).
 * - `get`, `update`, `cancel` resolve `undefined` / `false` for an unknown,
 *   expired, or foreign-principal task; the extension answers `-32602`.
 * - `update` validates each answer against the request it answers and throws
 *   a `ProtocolError` (`-32602`) for one that does not fit.
 * - `cancel` is cooperative: it resolves on acknowledgement, the task may
 *   still settle `completed` or `failed`. Idempotent on terminal tasks.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface TaskStore {
  create(params: CreateTaskParams): Promise<Task$1>;
  get(taskId: string, access?: TaskAccess): Promise<DetailedTask$1 | undefined>;
  update(taskId: string, inputResponses: InputResponses, access?: TaskAccess): Promise<boolean>;
  cancel(taskId: string, access?: TaskAccess): Promise<boolean>;
}
//#endregion
//#region src/ext/tasks/inMemoryStore.d.ts
/**
 * The writer side of a task, for the code that does the work. Obtained from
 * {@link InMemoryTaskStore.handle}; a persistent store exposes its own
 * equivalent (or none, when the work reports through the store directly).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface TaskHandle {
  readonly taskId: string;
  /** Aborted when `tasks/cancel` is acknowledged, the TTL expires, or the store closes; `signal.reason` says which. */
  readonly signal: AbortSignal;
  /** Writes `statusMessage` for pollers. */
  status(message: string): Promise<void>;
  /**
   * Moves the task to `input_required` with `requests` outstanding and
   * resolves once `tasks/update` has answered every key (partial updates
   * accumulate). Rejects if the task is cancelled, purged or settled while
   * waiting, when another `requireInput` is already outstanding, when a
   * key was used earlier in the task, and when a request needs a client
   * capability the creating request did not declare.
   */
  requireInput(requests: InputRequests): Promise<InputResponses>;
  /** Settles the task `completed` with the tool's result; a tool-level failure is a result with `isError: true`. */
  complete(result: CallToolResult): Promise<void>;
  /** Settles the task `failed` with a JSON-RPC error, whose message becomes `statusMessage`; not for tool-level failures, which `complete`. */
  fail(error: {
    code: number;
    message: string;
    data?: unknown;
  }): Promise<void>;
}
/**
 * Options for {@link InMemoryTaskStore}.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface InMemoryTaskStoreOptions {
  /** Task id factory. Default `crypto.randomUUID()`. */
  createTaskId?: () => string;
  /** Clock, for tests. Default `Date.now`. */
  now?: () => number;
}
/**
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare class InMemoryTaskStore implements TaskStore {
  #private;
  constructor(options?: InMemoryTaskStoreOptions);
  /** Clears every timer and forgets every task. For tests and shutdown. */
  close(): void;
  create(params: CreateTaskParams): Promise<Task$1>;
  get(taskId: string, access?: TaskAccess): Promise<DetailedTask$1 | undefined>;
  update(taskId: string, inputResponses: InputResponses, access?: TaskAccess): Promise<boolean>;
  cancel(taskId: string, access?: TaskAccess): Promise<boolean>;
  /** The context recorded at creation, for the server's execution to pick the work up. */
  context(taskId: string): Record<string, unknown> | undefined;
  /** The writer handle for a task the store holds. Throws for an unknown task. */
  handle(taskId: string): TaskHandle;
}
//#endregion
//#region src/ext/tasks/tasksExtension.d.ts
/**
 * Options for {@link TasksExtension}.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
interface TasksExtensionOptions {
  /** Default retention for `create` when the caller gives none, ms; `null` = unlimited. Default 86_400_000 (24h). */
  defaultTtlMs?: number | null;
  /** Default polling hint for `create` when the caller gives none, ms. Default 5_000. */
  defaultPollIntervalMs?: number;
  /**
   * The identity a task is bound to, read from the request that creates it
   * and checked on every `tasks/*` request: a request with a different
   * principal gets "Task not found". `undefined` leaves the task unbound, so
   * its id is the only credential. The default is the OAuth client id plus
   * the token subject at `authInfo.extra.sub` when the token verifier sets
   * one; with a client shared between users and no subject there, set this
   * to the user's identity, or every user of that client can reach the
   * others' tasks.
   */
  principal?: (ctx: ServerContext) => string | undefined;
}
/**
 * What a tool handler passes to {@link TasksExtension.create}; every field optional.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CreateTaskOptions = Partial<Omit<CreateTaskParams, 'principal' | 'clientCapabilities'>>;
/**
 * The task handle a tool handler returns in place of a `CallToolResult`.
 * The 2026-07-28 result encoder forwards `resultType: "task"` for `tools/call`
 * verbatim, so the flat handle is the wire result, plus the empty `content`
 * array the server gives every tool result that has none.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TaskToolResult = CallToolResult & CreateTaskResult$1;
/**
 * Whether this request's `_meta` envelope declared the tasks extension.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const declaresTasksExtension: (ctx: ServerContext) => boolean;
/**
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare class TasksExtension implements ServerExtension {
  #private;
  readonly id = "io.modelcontextprotocol/tasks";
  readonly store: TaskStore;
  constructor(store: TaskStore, options?: TasksExtensionOptions);
  /**
   * Creates a task for the current `tools/call` and returns the handle the
   * tool handler answers with. Refuses (`-32021`) when the request did not
   * declare the extension; binds the task to the request's principal when
   * the transport knows one, and records the client capabilities the
   * request declared, which bound the input the task may ask for.
   */
  create(ctx: ServerContext, options?: CreateTaskOptions): Promise<TaskToolResult>;
  /**
   * Registers the extension's methods and its `tools/call` middleware. The
   * server calls this for each entry in `extensions`.
   *
   * Experimental: may change in a minor release while the extensions SEPs settle.
   *
   * @experimental
   */
  setup(ctx: ServerExtensionContext): void;
}
//#endregion
export { type CancelTaskParams, type CancelTaskRequest, type CancelTaskResult, type CancelledTask, type CompletedTask, type CreateTaskOptions, type CreateTaskParams, type CreateTaskResult, type DetailedTask, type FailedTask, type GetTaskParams, type GetTaskRequest, type GetTaskResult, InMemoryTaskStore, type InMemoryTaskStoreOptions, type InputRequest, type InputRequests, type InputRequiredTask, type InputResponse, type InputResponses, TASKS_EXTENSION_ID, TASK_STATUSES, type Task, type TaskAccess, type TaskHandle, type TaskInputRequest, type TaskInputRequests, type TaskInputResponse, type TaskInputResponses, type TaskStatus, type TaskStore, type TaskToolResult, TasksExtension, type TasksExtensionCapability, type TasksExtensionOptions, type UpdateTaskParams, type UpdateTaskRequest, type UpdateTaskResult, type WorkingTask, declaresTasksExtension };
//# sourceMappingURL=index.d.cts.map
import * as z from "zod/v4";

//#region src/ext/tasks/constants.d.ts

/**
 * Wire constants for the MCP Tasks extension (SEP-2663).
 *
 * Runtime-neutral: this module imports nothing.
 */
/**
 * The MCP Tasks extension identifier. An empty-object capability declares support.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const TASKS_EXTENSION_ID = "io.modelcontextprotocol/tasks";
/**
 * All task statuses, in lifecycle order (terminal states last).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const TASK_STATUSES: readonly ["working", "input_required", "completed", "failed", "cancelled"];
//#endregion
//#region src/ext/tasks/schemas.d.ts
/**
 * `TaskStatus`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const TaskStatusSchema: z.ZodEnum<{
  working: "working";
  input_required: "input_required";
  completed: "completed";
  failed: "failed";
  cancelled: "cancelled";
}>;
/**
 * An embedded (de-JSON-RPC'd) input request: an elicitation, sampling, or
 * roots request object (`{method, params}`), validated structurally.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const InputRequestSchema: z.ZodObject<{
  method: z.ZodString;
  params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>;
/**
 * An embedded input response: the bare result object for its request.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const InputResponseSchema: z.ZodRecord<z.ZodString, z.ZodUnknown>;
/**
 * `InputRequests` — keyed by identifiers unique over the task's lifetime.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const InputRequestsSchema: z.ZodRecord<z.ZodString, z.ZodObject<{
  method: z.ZodString;
  params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>>;
/**
 * `InputResponses` — keys correspond to outstanding inputRequest keys.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const InputResponsesSchema: z.ZodRecord<z.ZodString, z.ZodRecord<z.ZodString, z.ZodUnknown>>;
/**
 * `Task`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const TaskSchema: z.ZodObject<{
  taskId: z.ZodString;
  status: z.ZodEnum<{
    working: "working";
    input_required: "input_required";
    completed: "completed";
    failed: "failed";
    cancelled: "cancelled";
  }>;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `WorkingTask`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const WorkingTaskSchema: z.ZodObject<{
  status: z.ZodLiteral<"working">;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `InputRequiredTask`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const InputRequiredTaskSchema: z.ZodObject<{
  status: z.ZodLiteral<"input_required">;
  inputRequests: z.ZodRecord<z.ZodString, z.ZodObject<{
    method: z.ZodString;
    params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$loose>>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `CompletedTask` — the original request's result structure inlined.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const CompletedTaskSchema: z.ZodObject<{
  status: z.ZodLiteral<"completed">;
  result: z.ZodRecord<z.ZodString, z.ZodUnknown>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `FailedTask` — the JSON-RPC error object inlined.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const FailedTaskSchema: z.ZodObject<{
  status: z.ZodLiteral<"failed">;
  error: z.ZodObject<{
    code: z.ZodNumber;
    message: z.ZodString;
    data: z.ZodOptional<z.ZodUnknown>;
  }, z.core.$loose>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `CancelledTask`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const CancelledTaskSchema: z.ZodObject<{
  status: z.ZodLiteral<"cancelled">;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `DetailedTask` — discriminated on `status`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const DetailedTaskSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  status: z.ZodLiteral<"working">;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"input_required">;
  inputRequests: z.ZodRecord<z.ZodString, z.ZodObject<{
    method: z.ZodString;
    params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$loose>>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"completed">;
  result: z.ZodRecord<z.ZodString, z.ZodUnknown>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"failed">;
  error: z.ZodObject<{
    code: z.ZodNumber;
    message: z.ZodString;
    data: z.ZodOptional<z.ZodUnknown>;
  }, z.core.$loose>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"cancelled">;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>], "status">;
/**
 * `CreateTaskResult` — flat `Result & Task` with `resultType: "task"` (MUST).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const CreateTaskResultSchema: z.ZodObject<{
  resultType: z.ZodLiteral<"task">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  taskId: z.ZodString;
  status: z.ZodEnum<{
    working: "working";
    input_required: "input_required";
    completed: "completed";
    failed: "failed";
    cancelled: "cancelled";
  }>;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
}, z.core.$loose>;
/**
 * `GetTaskResult` — a `DetailedTask` variant with `resultType: "complete"` (MUST).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const GetTaskResultSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  status: z.ZodLiteral<"working">;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"input_required">;
  inputRequests: z.ZodRecord<z.ZodString, z.ZodObject<{
    method: z.ZodString;
    params: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$loose>>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"completed">;
  result: z.ZodRecord<z.ZodString, z.ZodUnknown>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"failed">;
  error: z.ZodObject<{
    code: z.ZodNumber;
    message: z.ZodString;
    data: z.ZodOptional<z.ZodUnknown>;
  }, z.core.$loose>;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>, z.ZodObject<{
  status: z.ZodLiteral<"cancelled">;
  taskId: z.ZodString;
  statusMessage: z.ZodOptional<z.ZodString>;
  createdAt: z.ZodString;
  lastUpdatedAt: z.ZodString;
  ttlMs: z.ZodNullable<z.ZodInt>;
  pollIntervalMs: z.ZodOptional<z.ZodInt>;
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>], "status">;
/**
 * `UpdateTaskResult` — empty ack with `resultType: "complete"` (MUST).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const UpdateTaskResultSchema: z.ZodObject<{
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>;
/**
 * `CancelTaskResult` — empty ack with `resultType: "complete"` (MUST).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const CancelTaskResultSchema: z.ZodObject<{
  resultType: z.ZodLiteral<"complete">;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>;
/**
 * `tasks/get` params (`_meta` carries the modern per-request envelope).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const GetTaskParamsSchema: z.ZodObject<{
  taskId: z.ZodString;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>;
/**
 * `GetTaskRequest`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const GetTaskRequestSchema: z.ZodObject<{
  jsonrpc: z.ZodLiteral<"2.0">;
  id: z.ZodUnion<readonly [z.ZodString, z.ZodInt]>;
  method: z.ZodLiteral<"tasks/get">;
  params: z.ZodObject<{
    taskId: z.ZodString;
    _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$loose>;
}, z.core.$loose>;
/**
 * `tasks/update` params (`_meta` carries the modern per-request envelope).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const UpdateTaskParamsSchema: z.ZodObject<{
  taskId: z.ZodString;
  inputResponses: z.ZodRecord<z.ZodString, z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>;
/**
 * `UpdateTaskRequest`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const UpdateTaskRequestSchema: z.ZodObject<{
  jsonrpc: z.ZodLiteral<"2.0">;
  id: z.ZodUnion<readonly [z.ZodString, z.ZodInt]>;
  method: z.ZodLiteral<"tasks/update">;
  params: z.ZodObject<{
    taskId: z.ZodString;
    inputResponses: z.ZodRecord<z.ZodString, z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$loose>;
}, z.core.$loose>;
/**
 * `tasks/cancel` params (`_meta` carries the modern per-request envelope).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const CancelTaskParamsSchema: z.ZodObject<{
  taskId: z.ZodString;
  _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$loose>;
/**
 * `CancelTaskRequest`
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const CancelTaskRequestSchema: z.ZodObject<{
  jsonrpc: z.ZodLiteral<"2.0">;
  id: z.ZodUnion<readonly [z.ZodString, z.ZodInt]>;
  method: z.ZodLiteral<"tasks/cancel">;
  params: z.ZodObject<{
    taskId: z.ZodString;
    _meta: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$loose>;
}, z.core.$loose>;
/**
 * `TasksExtensionCapability` — an empty object declares support.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
declare const TasksExtensionCapabilitySchema: z.ZodObject<{}, z.core.$strict>;
//#endregion
//#region src/ext/tasks/types.d.ts
/**
 * The status of a task.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TaskStatus = z.infer<typeof TaskStatusSchema>;
/**
 * A request embedded in a task for the client to fulfil: an elicitation,
 * sampling, or roots request (`{ method, params }`).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TaskInputRequest = z.infer<typeof InputRequestSchema>;
/**
 * Input requests keyed by identifiers unique over the task's lifetime.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TaskInputRequests = z.infer<typeof InputRequestsSchema>;
/**
 * The bare result object answering one input request.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TaskInputResponse = z.infer<typeof InputResponseSchema>;
/**
 * Input responses keyed like the input requests they answer.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TaskInputResponses = z.infer<typeof InputResponsesSchema>;
/**
 * Data associated with a task.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type Task = z.infer<typeof TaskSchema>;
/**
 * A task that is running.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type WorkingTask = z.infer<typeof WorkingTaskSchema>;
/**
 * A task waiting for the client to answer `inputRequests` through `tasks/update`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type InputRequiredTask = z.infer<typeof InputRequiredTaskSchema>;
/**
 * A finished task, with the original request's result inlined (`isError` tool results included).
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CompletedTask = z.infer<typeof CompletedTaskSchema>;
/**
 * A task that ended in a JSON-RPC error, inlined as `error`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type FailedTask = z.infer<typeof FailedTaskSchema>;
/**
 * A cancelled task.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CancelledTask = z.infer<typeof CancelledTaskSchema>;
/**
 * A task snapshot, discriminated on `status`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type DetailedTask = z.infer<typeof DetailedTaskSchema>;
/**
 * The task handle a request answers with: flat `Result & Task`, `resultType: "task"`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CreateTaskResult = z.infer<typeof CreateTaskResultSchema>;
/**
 * `tasks/get` params.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type GetTaskParams = z.infer<typeof GetTaskParamsSchema>;
/**
 * `tasks/get` request.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type GetTaskRequest = z.infer<typeof GetTaskRequestSchema>;
/**
 * `tasks/get` result: a `DetailedTask` with `resultType: "complete"`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type GetTaskResult = z.infer<typeof GetTaskResultSchema>;
/**
 * `tasks/update` params.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type UpdateTaskParams = z.infer<typeof UpdateTaskParamsSchema>;
/**
 * `tasks/update` request.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type UpdateTaskRequest = z.infer<typeof UpdateTaskRequestSchema>;
/**
 * `tasks/update` result: an empty ack.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type UpdateTaskResult = z.infer<typeof UpdateTaskResultSchema>;
/**
 * `tasks/cancel` params.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CancelTaskParams = z.infer<typeof CancelTaskParamsSchema>;
/**
 * `tasks/cancel` request.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CancelTaskRequest = z.infer<typeof CancelTaskRequestSchema>;
/**
 * `tasks/cancel` result: an empty ack.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type CancelTaskResult = z.infer<typeof CancelTaskResultSchema>;
/**
 * The capability a peer declares under `capabilities.extensions["io.modelcontextprotocol/tasks"]`.
 *
 * Experimental: may change in a minor release while the extensions SEPs settle.
 *
 * @experimental
 */
type TasksExtensionCapability = z.infer<typeof TasksExtensionCapabilitySchema>;
//#endregion
export { CancelTaskParams, CancelTaskParamsSchema, CancelTaskRequest, CancelTaskRequestSchema, CancelTaskResult, CancelTaskResultSchema, CancelledTask, CancelledTaskSchema, CompletedTask, CompletedTaskSchema, CreateTaskResult, CreateTaskResultSchema, DetailedTask, DetailedTaskSchema, FailedTask, FailedTaskSchema, GetTaskParams, GetTaskParamsSchema, GetTaskRequest, GetTaskRequestSchema, GetTaskResult, GetTaskResultSchema, InputRequestSchema, InputRequestsSchema, InputRequiredTask, InputRequiredTaskSchema, InputResponseSchema, InputResponsesSchema, TASKS_EXTENSION_ID, TASK_STATUSES, Task, TaskInputRequest, TaskInputRequests, TaskInputResponse, TaskInputResponses, TaskSchema, TaskStatus, TaskStatusSchema, TasksExtensionCapability, TasksExtensionCapabilitySchema, UpdateTaskParams, UpdateTaskParamsSchema, UpdateTaskRequest, UpdateTaskRequestSchema, UpdateTaskResult, UpdateTaskResultSchema, WorkingTask, WorkingTaskSchema };
//# sourceMappingURL=index.d.mts.map
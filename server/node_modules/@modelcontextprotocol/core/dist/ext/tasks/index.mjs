import * as z from "zod/v4";

//#region src/ext/tasks/constants.ts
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
const TASKS_EXTENSION_ID = "io.modelcontextprotocol/tasks";
/**
* All task statuses, in lifecycle order (terminal states last).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const TASK_STATUSES = [
	"working",
	"input_required",
	"completed",
	"failed",
	"cancelled"
];

//#endregion
//#region src/ext/tasks/schemas.ts
/**
* `TaskStatus`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const TaskStatusSchema = z.enum(TASK_STATUSES);
const MetaSchema = z.record(z.string(), z.unknown());
/**
* An embedded (de-JSON-RPC'd) input request: an elicitation, sampling, or
* roots request object (`{method, params}`), validated structurally.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputRequestSchema = z.looseObject({
	method: z.string(),
	params: z.record(z.string(), z.unknown()).optional()
});
/**
* An embedded input response: the bare result object for its request.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputResponseSchema = z.record(z.string(), z.unknown());
/**
* `InputRequests` — keyed by identifiers unique over the task's lifetime.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputRequestsSchema = z.record(z.string(), InputRequestSchema);
/**
* `InputResponses` — keys correspond to outstanding inputRequest keys.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputResponsesSchema = z.record(z.string(), InputResponseSchema);
const taskShape = {
	taskId: z.string(),
	status: TaskStatusSchema,
	statusMessage: z.string().optional(),
	createdAt: z.string(),
	lastUpdatedAt: z.string(),
	ttlMs: z.int().nullable(),
	pollIntervalMs: z.int().optional()
};
/**
* `Task`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const TaskSchema = z.looseObject(taskShape);
/**
* `WorkingTask`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const WorkingTaskSchema = z.looseObject({
	...taskShape,
	status: z.literal("working")
});
/**
* `InputRequiredTask`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputRequiredTaskSchema = z.looseObject({
	...taskShape,
	status: z.literal("input_required"),
	inputRequests: InputRequestsSchema
});
/**
* `CompletedTask` — the original request's result structure inlined.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CompletedTaskSchema = z.looseObject({
	...taskShape,
	status: z.literal("completed"),
	result: z.record(z.string(), z.unknown())
});
/**
* `FailedTask` — the JSON-RPC error object inlined.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const FailedTaskSchema = z.looseObject({
	...taskShape,
	status: z.literal("failed"),
	error: z.looseObject({
		code: z.number(),
		message: z.string(),
		data: z.unknown().optional()
	})
});
/**
* `CancelledTask`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelledTaskSchema = z.looseObject({
	...taskShape,
	status: z.literal("cancelled")
});
/**
* `DetailedTask` — discriminated on `status`.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const DetailedTaskSchema = z.discriminatedUnion("status", [
	WorkingTaskSchema,
	InputRequiredTaskSchema,
	CompletedTaskSchema,
	FailedTaskSchema,
	CancelledTaskSchema
]);
/**
* `CreateTaskResult` — flat `Result & Task` with `resultType: "task"` (MUST).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CreateTaskResultSchema = z.looseObject({
	...taskShape,
	resultType: z.literal("task"),
	_meta: MetaSchema.optional()
});
const completeResultShape = {
	resultType: z.literal("complete"),
	_meta: MetaSchema.optional()
};
/**
* `GetTaskResult` — a `DetailedTask` variant with `resultType: "complete"` (MUST).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const GetTaskResultSchema = z.discriminatedUnion("status", [
	WorkingTaskSchema.extend(completeResultShape),
	InputRequiredTaskSchema.extend(completeResultShape),
	CompletedTaskSchema.extend(completeResultShape),
	FailedTaskSchema.extend(completeResultShape),
	CancelledTaskSchema.extend(completeResultShape)
]);
/**
* `UpdateTaskResult` — empty ack with `resultType: "complete"` (MUST).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const UpdateTaskResultSchema = z.looseObject(completeResultShape);
/**
* `CancelTaskResult` — empty ack with `resultType: "complete"` (MUST).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelTaskResultSchema = z.looseObject(completeResultShape);
const RequestIdSchema = z.union([z.string(), z.int()]);
/**
* `tasks/get` params (`_meta` carries the modern per-request envelope).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const GetTaskParamsSchema = z.looseObject({
	taskId: z.string(),
	_meta: MetaSchema.optional()
});
/**
* `GetTaskRequest`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const GetTaskRequestSchema = z.looseObject({
	jsonrpc: z.literal("2.0"),
	id: RequestIdSchema,
	method: z.literal("tasks/get"),
	params: GetTaskParamsSchema
});
/**
* `tasks/update` params (`_meta` carries the modern per-request envelope).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const UpdateTaskParamsSchema = z.looseObject({
	taskId: z.string(),
	inputResponses: InputResponsesSchema,
	_meta: MetaSchema.optional()
});
/**
* `UpdateTaskRequest`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const UpdateTaskRequestSchema = z.looseObject({
	jsonrpc: z.literal("2.0"),
	id: RequestIdSchema,
	method: z.literal("tasks/update"),
	params: UpdateTaskParamsSchema
});
/**
* `tasks/cancel` params (`_meta` carries the modern per-request envelope).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelTaskParamsSchema = z.looseObject({
	taskId: z.string(),
	_meta: MetaSchema.optional()
});
/**
* `CancelTaskRequest`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelTaskRequestSchema = z.looseObject({
	jsonrpc: z.literal("2.0"),
	id: RequestIdSchema,
	method: z.literal("tasks/cancel"),
	params: CancelTaskParamsSchema
});
/**
* `TasksExtensionCapability` — an empty object declares support.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const TasksExtensionCapabilitySchema = z.strictObject({});

//#endregion
export { CancelTaskParamsSchema, CancelTaskRequestSchema, CancelTaskResultSchema, CancelledTaskSchema, CompletedTaskSchema, CreateTaskResultSchema, DetailedTaskSchema, FailedTaskSchema, GetTaskParamsSchema, GetTaskRequestSchema, GetTaskResultSchema, InputRequestSchema, InputRequestsSchema, InputRequiredTaskSchema, InputResponseSchema, InputResponsesSchema, TASKS_EXTENSION_ID, TASK_STATUSES, TaskSchema, TaskStatusSchema, TasksExtensionCapabilitySchema, UpdateTaskParamsSchema, UpdateTaskRequestSchema, UpdateTaskResultSchema, WorkingTaskSchema };
//# sourceMappingURL=index.mjs.map
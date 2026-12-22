const require_chunk = require('../../chunk-CbDLau6x.cjs');
let zod_v4 = require("zod/v4");
zod_v4 = require_chunk.__toESM(zod_v4);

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
const TaskStatusSchema = zod_v4.enum(TASK_STATUSES);
const MetaSchema = zod_v4.record(zod_v4.string(), zod_v4.unknown());
/**
* An embedded (de-JSON-RPC'd) input request: an elicitation, sampling, or
* roots request object (`{method, params}`), validated structurally.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputRequestSchema = zod_v4.looseObject({
	method: zod_v4.string(),
	params: zod_v4.record(zod_v4.string(), zod_v4.unknown()).optional()
});
/**
* An embedded input response: the bare result object for its request.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputResponseSchema = zod_v4.record(zod_v4.string(), zod_v4.unknown());
/**
* `InputRequests` — keyed by identifiers unique over the task's lifetime.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputRequestsSchema = zod_v4.record(zod_v4.string(), InputRequestSchema);
/**
* `InputResponses` — keys correspond to outstanding inputRequest keys.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputResponsesSchema = zod_v4.record(zod_v4.string(), InputResponseSchema);
const taskShape = {
	taskId: zod_v4.string(),
	status: TaskStatusSchema,
	statusMessage: zod_v4.string().optional(),
	createdAt: zod_v4.string(),
	lastUpdatedAt: zod_v4.string(),
	ttlMs: zod_v4.int().nullable(),
	pollIntervalMs: zod_v4.int().optional()
};
/**
* `Task`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const TaskSchema = zod_v4.looseObject(taskShape);
/**
* `WorkingTask`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const WorkingTaskSchema = zod_v4.looseObject({
	...taskShape,
	status: zod_v4.literal("working")
});
/**
* `InputRequiredTask`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const InputRequiredTaskSchema = zod_v4.looseObject({
	...taskShape,
	status: zod_v4.literal("input_required"),
	inputRequests: InputRequestsSchema
});
/**
* `CompletedTask` — the original request's result structure inlined.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CompletedTaskSchema = zod_v4.looseObject({
	...taskShape,
	status: zod_v4.literal("completed"),
	result: zod_v4.record(zod_v4.string(), zod_v4.unknown())
});
/**
* `FailedTask` — the JSON-RPC error object inlined.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const FailedTaskSchema = zod_v4.looseObject({
	...taskShape,
	status: zod_v4.literal("failed"),
	error: zod_v4.looseObject({
		code: zod_v4.number(),
		message: zod_v4.string(),
		data: zod_v4.unknown().optional()
	})
});
/**
* `CancelledTask`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelledTaskSchema = zod_v4.looseObject({
	...taskShape,
	status: zod_v4.literal("cancelled")
});
/**
* `DetailedTask` — discriminated on `status`.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const DetailedTaskSchema = zod_v4.discriminatedUnion("status", [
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
const CreateTaskResultSchema = zod_v4.looseObject({
	...taskShape,
	resultType: zod_v4.literal("task"),
	_meta: MetaSchema.optional()
});
const completeResultShape = {
	resultType: zod_v4.literal("complete"),
	_meta: MetaSchema.optional()
};
/**
* `GetTaskResult` — a `DetailedTask` variant with `resultType: "complete"` (MUST).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const GetTaskResultSchema = zod_v4.discriminatedUnion("status", [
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
const UpdateTaskResultSchema = zod_v4.looseObject(completeResultShape);
/**
* `CancelTaskResult` — empty ack with `resultType: "complete"` (MUST).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelTaskResultSchema = zod_v4.looseObject(completeResultShape);
const RequestIdSchema = zod_v4.union([zod_v4.string(), zod_v4.int()]);
/**
* `tasks/get` params (`_meta` carries the modern per-request envelope).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const GetTaskParamsSchema = zod_v4.looseObject({
	taskId: zod_v4.string(),
	_meta: MetaSchema.optional()
});
/**
* `GetTaskRequest`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const GetTaskRequestSchema = zod_v4.looseObject({
	jsonrpc: zod_v4.literal("2.0"),
	id: RequestIdSchema,
	method: zod_v4.literal("tasks/get"),
	params: GetTaskParamsSchema
});
/**
* `tasks/update` params (`_meta` carries the modern per-request envelope).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const UpdateTaskParamsSchema = zod_v4.looseObject({
	taskId: zod_v4.string(),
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
const UpdateTaskRequestSchema = zod_v4.looseObject({
	jsonrpc: zod_v4.literal("2.0"),
	id: RequestIdSchema,
	method: zod_v4.literal("tasks/update"),
	params: UpdateTaskParamsSchema
});
/**
* `tasks/cancel` params (`_meta` carries the modern per-request envelope).
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelTaskParamsSchema = zod_v4.looseObject({
	taskId: zod_v4.string(),
	_meta: MetaSchema.optional()
});
/**
* `CancelTaskRequest`
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const CancelTaskRequestSchema = zod_v4.looseObject({
	jsonrpc: zod_v4.literal("2.0"),
	id: RequestIdSchema,
	method: zod_v4.literal("tasks/cancel"),
	params: CancelTaskParamsSchema
});
/**
* `TasksExtensionCapability` — an empty object declares support.
*
* Experimental: may change in a minor release while the extensions SEPs settle.
*
* @experimental
*/
const TasksExtensionCapabilitySchema = zod_v4.strictObject({});

//#endregion
exports.CancelTaskParamsSchema = CancelTaskParamsSchema;
exports.CancelTaskRequestSchema = CancelTaskRequestSchema;
exports.CancelTaskResultSchema = CancelTaskResultSchema;
exports.CancelledTaskSchema = CancelledTaskSchema;
exports.CompletedTaskSchema = CompletedTaskSchema;
exports.CreateTaskResultSchema = CreateTaskResultSchema;
exports.DetailedTaskSchema = DetailedTaskSchema;
exports.FailedTaskSchema = FailedTaskSchema;
exports.GetTaskParamsSchema = GetTaskParamsSchema;
exports.GetTaskRequestSchema = GetTaskRequestSchema;
exports.GetTaskResultSchema = GetTaskResultSchema;
exports.InputRequestSchema = InputRequestSchema;
exports.InputRequestsSchema = InputRequestsSchema;
exports.InputRequiredTaskSchema = InputRequiredTaskSchema;
exports.InputResponseSchema = InputResponseSchema;
exports.InputResponsesSchema = InputResponsesSchema;
exports.TASKS_EXTENSION_ID = TASKS_EXTENSION_ID;
exports.TASK_STATUSES = TASK_STATUSES;
exports.TaskSchema = TaskSchema;
exports.TaskStatusSchema = TaskStatusSchema;
exports.TasksExtensionCapabilitySchema = TasksExtensionCapabilitySchema;
exports.UpdateTaskParamsSchema = UpdateTaskParamsSchema;
exports.UpdateTaskRequestSchema = UpdateTaskRequestSchema;
exports.UpdateTaskResultSchema = UpdateTaskResultSchema;
exports.WorkingTaskSchema = WorkingTaskSchema;
//# sourceMappingURL=index.cjs.map
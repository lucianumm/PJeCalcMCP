
//#region src/server/paramHeaderSources.ts
const sources = /* @__PURE__ */ new WeakMap();
function registerParamHeaderSource(mcp, methods, resolve) {
	const lookups = sources.get(mcp) ?? /* @__PURE__ */ new Map();
	for (const method of methods) lookups.set(method, resolve);
	sources.set(mcp, lookups);
}
function paramHeaderSchemaFor(mcp, method, name) {
	return sources.get(mcp)?.get(method)?.(name);
}

//#endregion
//#region src/server/streamingMethods.ts
const streamingMethods = /* @__PURE__ */ new WeakMap();
function markStreamingMethod(server, method) {
	const methods = streamingMethods.get(server) ?? /* @__PURE__ */ new Set();
	methods.add(method);
	streamingMethods.set(server, methods);
}
function isStreamingMethod(server, method) {
	return streamingMethods.get(server)?.has(method) === true;
}

//#endregion
Object.defineProperty(exports, 'isStreamingMethod', {
  enumerable: true,
  get: function () {
    return isStreamingMethod;
  }
});
Object.defineProperty(exports, 'markStreamingMethod', {
  enumerable: true,
  get: function () {
    return markStreamingMethod;
  }
});
Object.defineProperty(exports, 'paramHeaderSchemaFor', {
  enumerable: true,
  get: function () {
    return paramHeaderSchemaFor;
  }
});
Object.defineProperty(exports, 'registerParamHeaderSource', {
  enumerable: true,
  get: function () {
    return registerParamHeaderSource;
  }
});
//# sourceMappingURL=streamingMethods-DVNOKZVo.cjs.map
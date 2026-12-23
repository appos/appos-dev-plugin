/**
 * Core-plugin namespaces added in host waves fn-70 .. fn-101 (+ fn-118).
 *
 * Generated against the host's Swift JSExport protocols (ground truth:
 * `Sources/TwoPanez/Services/Plugins/PluginContextBridge.swift`
 * `PluginContextExport` and the per-plugin bridge files). The host's own
 * `plugin-api.d.ts` has known drift (fn-150) — the Swift protocols win.
 *
 * All Promise-returning methods reject with sanitized errors; the platform
 * anti-enumeration convention applies throughout: read-shaped denials
 * degrade (`[]` / `null` / `false` / `unknownRef`), mutation-shaped denials
 * throw sanitized errors.
 *
 * @version 3.0.0
 * @since host 1.0.0 (AppOS launch baseline)
 */
/** Any JSON-serializable value crossing the JS ⇄ Swift bridge. */
export type AnyJSONValue = null | boolean | number | string | AnyJSONValue[] | {
    [key: string]: AnyJSONValue;
};
/** A cancellable registration returned by `.register(...)`-style methods. */
export interface CancellableRegistration {
    /** Cancels/unregisters this contribution. */
    cancel(): Promise<void>;
}
/** Synchronous subscription handle returned by `on*`-style methods. */
export interface SubscriptionHandle {
    /** Cancels the subscription. */
    cancel(): void;
}
/**
 * Reference to a blob held by a plugin-scoped BlobStore (fn-91 pattern).
 * Payloads above the owner store's inline threshold live in sidecar files.
 */
export interface BlobRef {
    /** Opaque blob reference id. */
    refId: string;
    /** Owning plugin id (blob is read THROUGH the owner's BlobStore). */
    ownerPluginId?: string;
    /** Content hash, when known. */
    hash?: string;
    /** Byte size, when known. */
    size?: number;
}
/** Namespace declaration spec for `store.declareNamespace`. */
export interface StoreNamespaceSpec {
    /** Namespace name (e.g., "myplugin:cache"). */
    name: string;
    /** Optional JSON schema for documents in this namespace. */
    schema?: AnyJSONValue;
    /** Retention/compaction hints. */
    retention?: AnyJSONValue;
}
/**
 * Durable, Promise-shaped document + KV storage (fn-71). This is the storage
 * plane every core plugin builds on. `context.storage` remains the legacy
 * synchronous KV tier.
 *
 * Scopes: `store.namespace.own`, `store.namespace.declare`,
 * `store.namespace.shared.read`, `store.namespace.enumerate`, plus
 * contributor scopes `store.{backend,migrator,indexer}.register`.
 *
 * @since fn-71
 */
export interface StoreAPI {
    /** Declares (or re-declares idempotently) a namespace. */
    declareNamespace(spec: StoreNamespaceSpec): Promise<void>;
    /** Upserts a document by id. */
    put(namespace: string, id: string, doc: AnyJSONValue): Promise<void>;
    /** Gets a document by id, or null. */
    get(namespace: string, id: string): Promise<AnyJSONValue | null>;
    /** Deletes a document by id. */
    delete(namespace: string, id: string): Promise<void>;
    /** Queries documents in a namespace. */
    query(namespace: string, query: AnyJSONValue): Promise<AnyJSONValue[]>;
    /** Sets a KV entry. */
    setKV(namespace: string, key: string, value: AnyJSONValue): Promise<void>;
    /** Gets a KV entry, or null. */
    getKV(namespace: string, key: string): Promise<AnyJSONValue | null>;
    /** Deletes a KV entry. */
    deleteKV(namespace: string, key: string): Promise<void>;
    /** Lists KV keys, optionally filtered by prefix. */
    listKV(namespace: string, prefix?: string): Promise<string[]>;
    /** Compacts a namespace. */
    compact(namespace: string): Promise<void>;
    /** Exports a namespace as base64 JSONL. */
    export(namespace: string): Promise<string>;
    /**
     * Imports namespace data previously produced by `export()`.
     *
     * QUIRK: the JS method name is `importData` (NOT `import` — reserved word).
     */
    importData(namespace: string, data: string): Promise<void>;
}
/**
 * Discriminated union describing the typed kind of a credential. Mirrors the
 * Swift ``CredentialKind`` Codable envelope (AD-9): `{ type, params }`.
 *
 * Built-in kinds:
 * - `{ type: "apiKey", params: { service: "openai" } }`
 * - `{ type: "tokenPair", params: { service: "github" } }`
 * - `{ type: "bearerToken", params: { service: "slack" } }`
 * - `{ type: "oauthToken", params: { service: "github", scope: ["repo"] } }`
 * - `{ type: "basicAuth", params: { service: "jira" } }`
 * - `{ type: "certKey", params: { label: "prod-mtls" } }`
 * - `{ type: "sshKey", params: { host: "github.com" } }`
 * - `{ type: "signedJWT", params: { service: "github" } }`
 *
 * Plugin-contributed kinds:
 * - `{ type: "custom", params: { pluginId: "com.acme.vault", typeId: "foo" } }`
 */
export type CredentialKindDescriptor =
  | { type: "apiKey"; params: { service: string } }
  | { type: "tokenPair"; params: { service: string } }
  | { type: "bearerToken"; params: { service: string } }
  | { type: "oauthToken"; params: { service: string; scope: string[] } }
  | { type: "basicAuth"; params: { service: string } }
  | { type: "certKey"; params: { label: string } }
  | { type: "sshKey"; params: { host: string } }
  | { type: "signedJWT"; params: { service: string } }
  | { type: "custom"; params: { pluginId: string; typeId: string } };

/** Encoded CredentialSource returned inside CredentialRef (bridge fields are flat). */
export type CredentialSource =
  | { type: "keychain" }
  | { type: "bridge"; bridgeId: string; lookup?: Record<string, string> }
  | { type: "manual" };

/** find() accepts the encoded source or the legacy nested bridge filter. */
export type CredentialSourceDescriptor = CredentialSource | {
  type: "bridge";
  params: { bridgeId: string; lookup?: Record<string, string> };
};

/**
 * Opaque credential reference. Contains no secret material; safe to persist
 * in the plugin's own storage. Pass `id` to `vault.use(refId, ...)` to access
 * the material.
 */
export interface CredentialRef {
  /** Stable UUID identifier (primary key in the vault's in-memory index). */
  id: string;
  /** Typed kind of credential. */
  kind: CredentialKindDescriptor;
  /** Human-readable label (e.g. "GitHub (work)"). */
  label: string;
  /** Plugin that originally stored the credential. */
  ownerPluginId: string;
  /** Creation timestamp (ISO 8601). */
  createdAt: string;
  /** Optional expiry timestamp (ISO 8601). */
  expiresAt?: string;
  /** Optional rotator extension id (`credentials.rotator` contribution). */
  rotatorId?: string;
  /** Where the material is stored. */
  source: CredentialSource;
}

/**
 * Input discriminated union for `vault.store(kind, label, material)`. The
 * material type must match the declared credential kind — Swift validates
 * the pairing and rejects mismatches.
 */
export type VaultStoreInput =
  | { type: "string"; value: string }
  | { type: "tokenPair"; accessToken: string; refreshToken?: string }
  | { type: "basicAuth"; username: string; password: string }
  | { type: "data"; base64: string };

/** Selectors that may be used to place one field of opaque Vault material. */
export type VaultTemplateSecretField =
  | "string"
  | "accessToken"
  | "refreshToken"
  | "username"
  | "password";

/** A literal JSON value in a Vault request body template. */
export interface VaultTemplateLiteralNode {
  type: "literal";
  value: AnyJSONValue;
}

/** A secret field resolved host-side from a handle passed to `vault.use`. */
export interface VaultTemplateSecretNode {
  type: "secret";
  handleId: string;
  field: VaultTemplateSecretField;
}

/** A JSON object node. Object keys must be unique. */
export interface VaultTemplateObjectNode {
  type: "object";
  fields: Array<{ name: string; value: VaultTemplateJSONNode }>;
}

/** A JSON array node. */
export interface VaultTemplateArrayNode {
  type: "array";
  items: VaultTemplateJSONNode[];
}

export type VaultTemplateJSONNode =
  | VaultTemplateLiteralNode
  | VaultTemplateSecretNode
  | VaultTemplateObjectNode
  | VaultTemplateArrayNode;

/** A string literal or secret field in a form-encoded body. */
export type VaultTemplateTextNode =
  | { type: "literal"; value: string }
  | VaultTemplateSecretNode;

/** Host-side credential insertion into JSON or form-encoded request bodies. */
export type VaultBodyTemplate =
  | { encoding: "json"; value: VaultTemplateJSONNode }
  | { encoding: "form"; fields: Array<{ name: string; value: VaultTemplateTextNode }> };

/** One path segment, encoded by the host before the request leaves the process. */
export type VaultPathTemplateSegment =
  | { type: "literal"; value: string }
  | VaultTemplateSecretNode;

/** Host-side credential insertion into URL path segments. */
export interface VaultPathTemplate {
  segments: VaultPathTemplateSegment[];
  trailingSlash?: boolean;
}

/**
 * Request descriptor passed to `vault.buildRequest(handleId, descriptor)`.
 * The vault reads credential material server-side and injects it into an auth
 * header, query item, body template, or path template. JS receives only an
 * opaque, single-use request ID, never the credential URL or material.
 */
export interface VaultRequestDescriptor {
  /** Request URL (must be HTTPS for non-localhost). */
  url: string;
  /** HTTP method (default: "GET"). */
  method?: string;
  /** Additional headers (non-auth). Record of `name → value`. */
  headers?: Record<string, string>;
  /** Request body as a UTF-8 string. */
  body?: string;
  /** Optional binary body as base64. Takes precedence over `body`. */
  bodyBase64?: string;
  /**
   * Host-side credential insertion into a JSON or form body. Template secret
   * nodes reference the opaque handle passed to `vault.use`; raw material
   * never enters JavaScript. This may be combined with `pathTemplate`.
   */
  bodyTemplate?: VaultBodyTemplate;
  /**
   * Host-side credential insertion into URL path segments. Each segment is
   * encoded as one path component, so secret delimiters cannot alter the
   * request route. A path template requires at least one secret segment and
   * disables redirects. This may be combined with `bodyTemplate`.
   */
  pathTemplate?: VaultPathTemplate;
  /**
   * Header name to inject auth into.
   * - `"bearer"` / `"basic"`: defaults to `"Authorization"`.
   * - `"apiKey"`: required unless `queryParameterName` is supplied.
   * - `"raw"`: required.
   * Mutually exclusive with `queryParameterName`.
   */
  headerName?: string;
  /**
   * Inject an API key as a query item instead of a header. Valid only with
   * `scheme: "apiKey"` and no `headerName`. Must be a nonempty ASCII name
   * containing only letters, digits, `-`, `.`, `_`, or `~`.
   * Rejects an existing query item with the same decoded name. The host
   * encodes the credential once and keeps the resulting URL opaque.
   * Query-authenticated requests reject redirects.
   */
  queryParameterName?: string;
  /**
   * Auth scheme. Controls how the material is injected:
   * - `"bearer"` → `Authorization: Bearer <accessToken>`
   * - `"basic"` → `Authorization: Basic base64(<user:pass>)`
   * - `"apiKey"` → `<headerName>: <value>` or a `queryParameterName` query item
   * - `"raw"` → `<headerName>: <value>` (no prefix)
   * - `"none"` → no header; required when the primary handle is used only
   *   by a body or path template
   */
  scheme: "bearer" | "basic" | "apiKey" | "raw" | "none";
}

/** Creation-time destination restriction; never grants network authority. */
export interface VaultStorePolicy {
  allowedHTTPSOrigin: string;
}

/** Non-secret metadata for native setup; no material or caller authority IDs. */
export interface VaultSetupRequest {
  service: string;
  keyName: string;
  origin: string;
}

export type VaultSetupStatus = "saved" | "existing" | "cancelled" | "expired" | "denied" | "unavailable" | "busy" | "failed" | "indeterminate";

export type VaultSetupResult =
  | { status: "saved"; keyRef: string }
  | { status: "existing"; keyRef: string }
  | { status: Exclude<VaultSetupStatus, "saved" | "existing">; keyRef?: never };

/**
 * Credentials Vault namespace (`context.vault`, fn-72).
 *
 * **Security invariant**: no method on this namespace returns raw credential
 * material. `use()` hands JS an opaque handle id; the only way to consume
 * the material is via the server-side builders `buildRequest` / `injectHeader`
 * which write auth directly into a `URLRequest` held by the host.
 *
 * **Handle constraints**:
 * - Max 4 concurrent live handles per plugin.
 * - 5-second TTL per handle.
 * - Single-use: the first `buildRequest` / `injectHeader` call invalidates
 *   the handle (the callback-scoped TTL is a safety net).
 *
 * Permissions (see `vault.*` scopes in the plugin manifest):
 * - `store`, `rotate`, `revoke` → `vault.store`
 * - `find`                       → `vault.list`
 * - `use`                        → `vault.read`
 */
export interface VaultAPI {
  /**
   * Opens native credential selection or masked entry for active, unprotected
   * JavaScript user or Store plugins in the originating window. Call directly from
   * a native WebPanel message/request handler, before an await. The host binds the
   * current registration, activation-captured manifest and actually loaded declared
   * entrypoint (two files, 64 MiB combined) to that actual runtime and live window.
   * Requires current approved vault.store/read/list and network access to the exact
   * HTTPS origin; identity and permissions are rechecked through selection/commit.
   * Native setup grants no Builder deployment or ACP authority; those routes retain
   * their verified Builder binding. Saved-key use requires native selection.
   * Requests expire after 120 seconds; concurrent requests are busy.
   * A delayed/unrelated call without native origin returns unavailable. Retired
   * views/windows may settle terminal status in the same live app runtime, with
   * no ref; unavailable can follow a committed save and is not proof of no write.
   * Raw keys never enter JavaScript. Retired/replaced runtimes get no late callback.
   */
  requestSetup(request: VaultSetupRequest): Promise<VaultSetupResult>;
  /**
   * Stores a new credential and returns its opaque ref.
   *
   * Requires `vault.store` permission.
   *
   * @param kind - Credential kind descriptor.
   * @param label - Human-readable label (non-empty).
   * @param material - Typed material input (validated against `kind`).
   * @param policy - Optional immutable exact HTTPS origin restriction. Omitted or
   *   `undefined` preserves unscoped storage. A supplied policy must have exactly
   *   the own enumerable field `allowedHTTPSOrigin`, a valid HTTPS-origin string.
   *   Invalid shapes/origins reject with `INVALID_ARGUMENT` before writing.
   *   Manifest domains and sharing grants still apply; this never widens them.
   * @returns Promise resolving to the created `CredentialRef`.
   */
  store(
    kind: CredentialKindDescriptor,
    label: string,
    material: VaultStoreInput,
    policy?: VaultStorePolicy
  ): Promise<CredentialRef>;

  /**
   * Finds credential refs matching a filter.
   *
   * Requires `vault.list` permission.
   *
   * @param kind - Optional kind filter.
   * @param label - Optional exact-label filter.
   * @param source - Optional source filter. When `{ type: "bridge", params: { lookup } }`
   *   is supplied, the vault uses a non-enumerating bridge probe instead of listing.
   */
  find(
    kind?: CredentialKindDescriptor | null,
    label?: string | null,
    source?: CredentialSourceDescriptor | null
  ): Promise<CredentialRef[]>;

  /**
   * Opens a scoped material handle and invokes the callback with an opaque
   * handle id (UUID string). The callback is expected to pass the handle
   * to `vault.buildRequest` or `vault.injectHeader` — those server-side
   * builders consume the handle and return a request id for
   * `context.network.executeRequest(requestId)`.
   *
   * The handle is invalidated on first builder call, TTL expiry (5s), or
   * callback settlement — whichever comes first. Material bytes are zeroed
   * (`memset_s`) on invalidation.
   *
   * Requires `vault.read` permission.
   *
   * @param refId - Credential ref UUID.
   * @param purpose - Free-form purpose string recorded in the audit log.
   * @param body - Callback receiving the opaque handle id; may return a Promise.
   * @returns Promise resolving to the callback's return value.
   */
  use<T>(
    refId: string,
    purpose: string,
    body: (handleId: string) => T | Promise<T>
  ): Promise<T>;

  /**
   * Constructs a `URLRequest` with auth injected server-side. Consumes the
   * handle (single-use). Returns an opaque request id to pass to
   * `context.network.executeRequest(requestId)`.
   *
   * @param handleId - Material handle id from `vault.use(...)` callback.
   * @param descriptor - Request descriptor.
   * @returns Promise resolving to a single-use request id string.
   */
  buildRequest(
    handleId: string,
    descriptor: VaultRequestDescriptor
  ): Promise<string>;

  /**
   * Injects an auth header into a previously-registered request. Consumes
   * the handle (single-use) AND the existing request id. Returns a new
   * request id (old id is invalidated) that preserves single-use semantics.
   *
   * @param handleId - Material handle id.
   * @param requestId - Existing request id produced by a prior `buildRequest` or `injectHeader`.
   * @param headerName - Name of the header to inject.
   * @param scheme - Auth scheme (see `VaultRequestDescriptor.scheme`).
   * @returns Promise resolving to the new request id string.
   */
  injectHeader(
    handleId: string,
    requestId: string,
    headerName: string,
    scheme: "bearer" | "basic" | "apiKey" | "raw"
  ): Promise<string>;

  /**
   * Rotates the credential via its registered rotator extension. No-op if
   * no rotator is configured for the credential.
   *
   * Requires `vault.store` permission.
   */
  rotate(refId: string): Promise<true>;

  /**
   * Revokes and deletes the credential.
   *
   * Requires `vault.store` permission.
   */
  revoke(refId: string): Promise<true>;
}

// ============================================================================
// ============================================================================

export type VaultNamespace = VaultAPI;

/** Typed, schema-validated public action definition (fn-89). */
export interface ActionDefinition {
    /** Local action id (qualified as `<pluginId>:<id>` platform-wide). */
    id: string;
    /** Human title for palette display. */
    title?: string;
    /** JSON schema for input validation. */
    inputSchema?: AnyJSONValue;
    /** JSON schema for output. */
    outputSchema?: AnyJSONValue;
    /** Visibility sources (e.g., "user", "api", "agent", "automation"). */
    visibility?: string[];
    /** Approval policy ("auto" | "user" | "dangerous"). */
    approval?: string;
    /** Keyboard shortcut auto-bound into the command registry. */
    shortcut?: string;
    /** Additional metadata. */
    [key: string]: AnyJSONValue | undefined;
}
/** Receipt persisted for every action invocation (fn-89 pipeline). */
export interface ActionReceipt {
    /** Receipt id. */
    receiptId: string;
    /** Qualified action id. */
    actionId: string;
    /** Invocation outcome. */
    outcome: string;
    /** Additional receipt fields. */
    [key: string]: AnyJSONValue | undefined;
}
/**
 * Source that initiated an action invocation (fn-89). Mirrors the host's
 * canonical `InvocationSource` union.
 */
export type InvocationSource = "user" | "plugin" | "agent" | "recipe" | "sequence" | "system";
/**
 * Execution context passed as the SINGLE argument to an action handler
 * registered via `actions.register(...)` (fn-89). Mirrors exactly the
 * object the host constructs per invocation: the validated `input` plus
 * invocation metadata. Deliberately has NO index signature — the host
 * passes only these fields, so unknown-property access is a type error.
 */
export interface ActionExecutionContext {
    /** Unique id (UUID string) for this invocation. */
    invocationId: string;
    /** What initiated the invocation. */
    source: InvocationSource;
    /** Validated action input (`{}` when the action was invoked with empty input). */
    input: AnyJSONValue;
    /** Originating identity when known (e.g. calling plugin id); key absent otherwise. */
    sourceId?: string;
}
/**
 * Public Action Fabric (fn-89): validate → permission → approve → execute →
 * receipt.
 *
 * NOTE: `all()` may return manifest-only entries (badged "manifest only")
 * that surface `ACTION_NOT_FOUND` on invoke until the executable handler
 * binds via `register()`.
 *
 * @since fn-89
 */
export interface ActionsAPI {
    /**
     * Registers an executable action. Returns a handle token. [actions.register]
     *
     * The handler is invoked with a single {@link ActionExecutionContext}
     * argument carrying the validated `input` plus invocation metadata
     * (`invocationId`, `source`, optional `sourceId`) — NOT the raw input
     * value. Read the action input via `exec.input`.
     */
    register(def: ActionDefinition, handler: (exec: ActionExecutionContext) => AnyJSONValue | Promise<AnyJSONValue>): Promise<string>;
    /** Projects an existing command into the action catalog. [actions.register] */
    registerFromCommand(commandId: string, metadata: Partial<ActionDefinition>): Promise<string>;
    /**
     * Invokes an action through the full pipeline.
     * [actions.invoke; source "agent" additionally requires actions.invoke.agent]
     */
    invoke(id: string, input: AnyJSONValue, source?: string): Promise<ActionReceipt>;
    /** Lists merged executable + manifest-declared actions. [actions.list] */
    all(): Promise<ActionDefinition[]>;
    /** Unregisters by handle token. [actions.register] */
    unregister(handleToken: string): Promise<void>;
}
/**
 * Command palette integration for public actions (fn-89).
 * @since fn-89
 */
export interface PaletteAPI {
    /** Queries the merged action catalog. [actions.list] */
    query(text: string, scope?: string): Promise<ActionDefinition[]>;
    /** Pins an action in the palette. [palette.contribute.scope] */
    pin(id: string): Promise<boolean>;
    /** Unpins an action. */
    unpin(id: string): Promise<boolean>;
    /** Returns recent palette invocations. [palette.history] */
    history(limit?: number): Promise<Array<{
        qualifiedId: string;
        timestamp: string;
    }>>;
}
/** Result row from `scheduler.history` / `scheduler.triggerNow`. */
export interface SchedulerRunResult {
    /** Run outcome. */
    outcome: string;
    /** Fire timestamp (ISO 8601). */
    firedAt?: string;
    /** Additional run fields. */
    [key: string]: AnyJSONValue | undefined;
}
export interface SchedulerJobSummary { jobId: string; name: string; enabled: boolean; nextFire: string | null; }
export interface SchedulerJobPage { jobs: SchedulerJobSummary[]; nextCursor: string | null; }
/**
 * Trigger-kind-agnostic job engine (fn-90). Built-in triggers: interval,
 * cron (DST-safe), notification (event-bus), fsEvents, calendar, powerState,
 * networkState, appLaunch, plus declarative custom trigger kinds.
 *
 * All methods require `scheduler.job.own`.
 *
 * @since fn-90
 */
export interface SchedulerAPI {
    /** Schedules a job. Returns an owner-scoped token + job id. */
    scheduleJob(spec: AnyJSONValue): Promise<{
        token: string;
        jobId: string;
    }>;
    listJobs(limit?: number, cursor?: string): Promise<SchedulerJobPage>;
    acquire(jobId: string): Promise<{ token: string; jobId: string }>;
    /** Cancels (removes) a job. */
    cancel(token: string): Promise<void>;
    /** Pauses a job. */
    pause(token: string): Promise<void>;
    /** Resumes a paused job. */
    resume(token: string): Promise<void>;
    /** Mutates a job in place. */
    update(token: string, mutation: AnyJSONValue): Promise<void>;
    /** Returns recent run history. */
    history(token: string, limit?: number): Promise<SchedulerRunResult[]>;
    /** Next wall-clock fire time (ISO 8601), or null. */
    nextFire(token: string): Promise<string | null>;
    /** Fires the job immediately through the normal dispatch pipeline. */
    triggerNow(token: string): Promise<SchedulerRunResult>;
}
/** A URI-addressable structured document (`<scheme>://<opaque-path>`). */
export interface ResourceDocument {
    /** Canonical URI. */
    uri: string;
    /** Document payload. */
    data: AnyJSONValue;
    /** Additional envelope fields (etag, fetchedAt, ...). */
    [key: string]: AnyJSONValue | undefined;
}
/** Resource provider descriptor (may contain `{placeholder}` patterns). */
export interface ResourceDescriptor {
    /** URI or URI pattern (e.g., "scheduler://job/{id}"). */
    uri: string;
    /** Access tier ("public" | "elevated"). */
    access?: string;
    /** Additional descriptor fields. */
    [key: string]: AnyJSONValue | undefined;
}
/** Transactional batch registration handle from `resources.beginBatch()`. */
export interface ResourceBatchHandle {
    /** Stages a provider registration inside the batch. */
    install(descriptor: ResourceDescriptor, resolver: (uri: string) => AnyJSONValue | Promise<AnyJSONValue>): Promise<void>;
    /** Commits all staged registrations atomically. */
    commit(): Promise<void>;
    /** Rolls back the batch. */
    rollback(): Promise<void>;
}
/**
 * Shared read plane for AppOS state (fn-92).
 * @since fn-92
 */
export interface ResourcesAPI {
    /** Registers a resource provider. Returns a provider token. [resources.provider.register] */
    register(descriptor: ResourceDescriptor, resolver: (uri: string) => AnyJSONValue | Promise<AnyJSONValue>): Promise<string>;
    /** Unregisters a provider by token. */
    unregister(token: string): Promise<void>;
    /** Begins a transactional multi-provider registration batch. [resources.provider.register] */
    beginBatch(): Promise<ResourceBatchHandle>;
    /** Resolves a URI to a document (SWR cache + single-flight). [resources.read] */
    resolve(uri: string, opts?: AnyJSONValue): Promise<ResourceDocument>;
    /** Watches a URI (200ms coalesced). Returns a watch token. [resources.watch] */
    watch(uri: string, handler: (doc: ResourceDocument) => void, opts?: AnyJSONValue): Promise<string>;
    /** Cancels a watch. */
    unwatch(token: string): Promise<void>;
    /** Lists registered resource descriptors. [resources.read] */
    list(opts?: AnyJSONValue): Promise<ResourceDescriptor[]>;
    /** Signals that a provider-owned URI changed. */
    notifyChange(token: string, uri: string): Promise<void>;
}
/** Mixed-template token value from `tokens.resolveJson`. */
export type TokenValue = AnyJSONValue;
/**
 * Dotted-path token providers + template resolution (fn-92), e.g.
 * `{{project.name}}`.
 * @since fn-92
 */
export interface TokensAPI {
    /** Registers a token provider for a dotted prefix. [tokens.provider.register] */
    registerProvider(prefix: string, provider: AnyJSONValue, resolver: (path: string) => AnyJSONValue | Promise<AnyJSONValue>): Promise<string>;
    /** Unregisters a token provider by token. */
    unregisterProvider(token: string): Promise<void>;
    /** Resolves `{{a.b.c}}` templates inside a string. [resources.read] */
    resolveString(template: string, opts?: AnyJSONValue): Promise<string>;
    /** Resolves a template preserving JSON types per the mixed-template contract. [resources.read] */
    resolveJson(template: string, opts?: AnyJSONValue): Promise<TokenValue>;
}
/** Frozen-at-compose snapshot of resources + tokens (fn-92). */
export interface ComposedContextBundle {
    /** Bundle id. */
    bundleId: string;
    /** Deterministic content hash spanning resources + tokens + metadata. */
    hash: string;
    /** Additional bundle fields. */
    [key: string]: AnyJSONValue | undefined;
}
/** Opaque elevation ticket (5-minute expiry; revoked on plugin deactivate). */
export interface ElevationTicket {
    /** Ticket id (UUID). */
    id: string;
}
/**
 * ContextBundle composition (fn-92).
 *
 * QUIRK: `context.bundles` is the fn-92 ContextBundle namespace — DISTINCT
 * from `context.clipboard.bundles` (fn-91 clipboard bundles).
 *
 * @since fn-92
 */
export interface BundlesAPI {
    /** Composes a frozen bundle. [context.compose] */
    compose(spec: AnyJSONValue): Promise<ComposedContextBundle>;
    /** Gets an owned bundle (owner-only; cross-plugin reads return null). */
    get(bundleId: string, opts?: AnyJSONValue): Promise<ComposedContextBundle | null>;
    /** Computes the deterministic bundle hash. */
    hash(bundle: AnyJSONValue): Promise<string>;
    /** Mints an elevation ticket for elevated resources (e.g., vault://). */
    elevate(spec: AnyJSONValue): Promise<ElevationTicket>;
    /** Reads a blob referenced by a bundle. */
    readBlob(refId: string, opts?: AnyJSONValue): Promise<{
        dataBase64: string;
    } | null>;
}
/** Entity record with persisted + computed field overlay. */
export interface EntityRecord {
    /** Entity type (e.g., "project", "scheduler.job"). */
    entityType: string;
    /** Entity id. */
    entityId: string;
    /** Field values. */
    fields?: Record<string, AnyJSONValue>;
    /** Additional record fields. */
    [key: string]: AnyJSONValue | undefined;
}
/** Paged result of `entities.query`. */
export interface EntityQueryResult {
    /** Matching records. */
    records: EntityRecord[];
    /** Pagination cursor, or null. */
    cursor?: string | null;
}
/**
 * Universal entity-resolution plane (fn-93). 6 v1 entity types plus
 * plugin-attached fields.
 *
 * NOTE: There is deliberately NO `delete` method (AD-FN93-50).
 *
 * @since fn-93
 */
export interface EntitiesAPI {
    /** Gets an entity type definition, or null. [entities.read] */
    getType(entityType: string): Promise<AnyJSONValue | null>;
    /** Lists entity type definitions. [entities.read] */
    listTypes(opts?: AnyJSONValue): Promise<AnyJSONValue[]>;
    /** Gets a single entity record, or null. [entities.read] */
    get(entityType: string, entityId: string, opts?: AnyJSONValue): Promise<EntityRecord | null>;
    /** Runs a v1 query envelope (operator-allowlisted, depth-capped). [entities.read] */
    query(query: AnyJSONValue): Promise<EntityQueryResult>;
    /** Watches an entity type. Returns a token. [entities.read] */
    watch(entityType: string, handler: (change: AnyJSONValue) => void, opts?: AnyJSONValue): Promise<string>;
    /** Cancels a watch. */
    unwatch(token: string): Promise<void>;
    /** Upserts an entity record. [entities.write] */
    upsert(entityType: string, partialRecord: Partial<EntityRecord>): Promise<EntityRecord>;
}
/**
 * Plugin-attached fields over fn-93 entities. Field TYPE registration is
 * declarative-only (manifest) per AD-FN93-51 — there is no
 * `fields.registerType`.
 *
 * @since fn-93
 */
export interface FieldsAPI {
    /** Lists field type definitions. [entities.read] */
    listTypes(opts?: AnyJSONValue): Promise<AnyJSONValue[]>;
    /** Attaches a field to an entity type. Returns an attachment token. [entities.field.attach.own] */
    attach(attachment: AnyJSONValue): Promise<string>;
    /** Detaches by token. */
    detach(token: string): Promise<void>;
    /** Lists field attachments for a type. [entities.read] */
    listAttachments(entityType: string, opts?: AnyJSONValue): Promise<AnyJSONValue[]>;
    /** Registers a computed-field provider. [entities.computedField.provide] */
    registerComputedProvider(provider: AnyJSONValue): Promise<string>;
    /** Sets a persisted field value. [entities.write] */
    setValue(entityType: string, entityId: string, fieldId: string, value: AnyJSONValue): Promise<void>;
    /** Clears a persisted field value. [entities.write] */
    clearValue(entityType: string, entityId: string, fieldId: string): Promise<void>;
    /** Gets a field value (persisted or computed), or null. [entities.read] */
    getValue(entityType: string, entityId: string, fieldId: string): Promise<AnyJSONValue | null>;
}
/** Immutable forensic execution record. */
export interface ExecutionRecord {
    /** Record id. */
    recordId: string;
    /** Record kind / source category. */
    kind?: string;
    /** Additional record fields (outcome, risk class, approval, artifacts...). */
    [key: string]: AnyJSONValue | undefined;
}
/**
 * Durable forensic record + approval ledger (fn-94).
 *
 * No bridge-level scope precheck — access is enforced row-level by the
 * cross-plugin gate. Anti-enum: read denials degrade to `[]`/`null`;
 * `markKeepForever` on unknown/foreign rows throws sanitized `unknownRef`.
 * Calls before plugin activation completes reject `LEDGER_NOT_AVAILABLE`.
 *
 * Scopes: `ledger.read.own`, `ledger.read.shared`.
 *
 * @since fn-94
 */
export interface LedgerAPI {
    /** Queries ledger records. */
    query(filter: AnyJSONValue): Promise<{
        records: ExecutionRecord[];
        nextScanCursor: AnyJSONValue | null;
    }>;
    /** Gets one record, or null. */
    get(recordId: string): Promise<ExecutionRecord | null>;
    /** Subscribes to matching new records. Returns a subscription id. */
    subscribe(filter: AnyJSONValue, handler: (record: ExecutionRecord) => void): Promise<string>;
    /** Cancels a subscription. */
    unsubscribe(subscriptionId: string): Promise<void>;
    /** One-way pin: sets `keepForever` (nil → true; never reversible). */
    markKeepForever(recordId: string): Promise<void>;
}
/** Saved-view definition over fn-93 entities. */
export interface SavedViewDefinition {
    /** View id. */
    viewId?: string;
    /** Entity query backing the view. */
    query?: AnyJSONValue;
    /** Layout kind (4 descriptor renderers + host-native "table"). */
    layout?: string;
    /** Additional definition fields. */
    [key: string]: AnyJSONValue | undefined;
}
/**
 * Host-rendered Saved Views (fn-95).
 * @since fn-95
 */
export interface ViewsAPI {
    /** Registers a saved view. Returns viewId. [views.register] */
    register(definition: SavedViewDefinition): Promise<string>;
    /** Unregisters a saved view. [views.register] */
    unregisterSavedView(viewId: string): Promise<void>;
    /** Lists saved views. [views.read] */
    list(filter?: AnyJSONValue): Promise<SavedViewDefinition[]>;
    /** Gets a saved view, or null. [views.read] */
    get(viewId: string): Promise<SavedViewDefinition | null>;
    /** Resolves the view's query (cached, single-flight). [views.read] */
    query(viewId: string): Promise<AnyJSONValue>;
    /** Subscribes to view refreshes. Returns a token. [views.read] */
    subscribe(viewId: string, callback: (result: AnyJSONValue) => void): Promise<string>;
    /** Cancels a subscription. */
    unsubscribe(token: string): Promise<void>;
    /** Forces a refresh now. [views.read] */
    refreshNow(viewId: string): Promise<void>;
    /** Renders a saved view into a registered panel. Returns panelId. [views.read] */
    renderIntoPanel(viewId: string, panelId: string, target: string): Promise<string>;
    /**
     * QUIRK: v1 stub — ALWAYS rejects `notSupportedV1` (VS-12). Row-action
     * invocation is deferred to v2.
     */
    invokeRow(viewId: string, rowId: string, actionId: string): Promise<never>;
}
/** A surface contribution row (fn-95). */
export interface SurfaceContribution {
    /** Target surface id ("sidebar.top" | "sidebar.bottom" | "pane.dashboard" | "status.left"). */
    surfaceId?: string;
    /** Additional contribution fields. */
    [key: string]: AnyJSONValue | undefined;
}
/**
 * Surface contributions (fn-95).
 *
 * QUIRK: the v1 RUNTIME bridge is a stub — all 3 methods reject
 * `notAvailableForJSPlugins`. The manifest-tier `surfaces.contribution`
 * extension-point path works end-to-end; declare contributions in
 * `plugin.json` `extensions[]` instead.
 *
 * Per-surface scopes: `surfaces.contribute.{sidebar.top, sidebar.bottom,
 * pane.dashboard, status.left}`.
 *
 * @since fn-95
 */
export interface SurfacesAPI {
    /** Rejects in v1 — use the manifest extensions[] path. */
    contribute(contribution: SurfaceContribution): Promise<string>;
    /** Rejects in v1. */
    withdraw(handleId: string): Promise<void>;
    /** Rejects in v1. */
    list(surfaceId?: string): Promise<SurfaceContribution[]>;
}
/**
 * Host-managed supervised subprocesses with stdio / jsonrpc-stdio framing
 * and MCP / LSP wrappers (fn-96). Sidecars run as native non-sandboxed
 * processes (Independent/Developer ID distribution only).
 *
 * @since fn-96
 */
export interface ProtocolsAPI {
    /** Registers a sidecar definition. Returns definitionId. [sidecars.definition.register] */
    registerSidecar(definition: AnyJSONValue): Promise<string>;
    /** Unregisters a sidecar definition. */
    unregisterSidecar(definitionId: string): Promise<void>;
    /** Gets a sidecar snapshot, or null (unified anti-enum read gate). */
    getSidecar(definitionId: string): Promise<AnyJSONValue | null>;
    /** Calls a sidecar method. [sidecars.instance.start] */
    call(sidecarId: string, method: string, params: AnyJSONValue, options?: AnyJSONValue): Promise<AnyJSONValue>;
    /** Streaming call — `onChunk` fires per chunk; promise resolves with the final result. */
    callStreaming(sidecarId: string, method: string, params: AnyJSONValue, onChunk: (chunk: AnyJSONValue) => void, options?: AnyJSONValue): Promise<AnyJSONValue>;
    /** Subscribes to a sidecar event. */
    subscribe(sidecarId: string, eventName: string, handler: (event: AnyJSONValue) => void): Promise<{
        subscriptionToken: string;
    }>;
    /** Cancels a sidecar event subscription. */
    unsubscribe(subscriptionToken: string): Promise<void>;
}
/** Handle returned from `notifications.emit`. */
export interface NotificationHandle {
    /** Notification id. */
    notificationId: string;
    /** Additional handle fields. */
    [key: string]: AnyJSONValue | undefined;
}
/**
 * Single outbound notification surface (fn-97). Emitters NEVER choose a
 * channel — user-authored routing rules + the filter chain decide delivery.
 *
 * `emit` / `cancel` / `history` are routed through the fn-89 Invoker.
 *
 * @since fn-97
 */
export interface NotificationsAPI {
    /**
     * Emits a typed notification. [notifications.emit]
     * NOTE: `.agent`-sourced emits fail with
     * `notifications:agentAttributionUnavailable` until fn-121 ships.
     */
    emit(input: AnyJSONValue): Promise<NotificationHandle>;
    /**
     * Cancels by notification id.
     * QUIRK (AD-FN97-57): returns boolean UNIFORMLY — `false` collapses
     * missing / foreign-emitter / already-terminal handles; never throws
     * `unknownNotificationHandle` in v1.
     */
    cancel(notificationId: string): Promise<boolean>;
    /** Reads own delivery history. [notifications.log.read] */
    history(filter?: AnyJSONValue): Promise<AnyJSONValue[]>;
    /**
     * Subscribes to notification action button invocations (SYNCHRONOUS
     * per AD-FN97-85; filtered per-emitter by the host bridge).
     * [notifications.action.register]
     */
    onAction(categoryId: string, actionId: string, handler: (invocation: AnyJSONValue) => void): SubscriptionHandle;
    /** Channel contributor sub-bridge (requires manifest `notifications.channel` contribution). */
    channels: {
        /** Binds the runtime handler for a manifest-declared channel. [notifications.channel.register] */
        bind(channelId: string, handler: (delivery: AnyJSONValue) => AnyJSONValue | Promise<AnyJSONValue>): unknown;
        /**
         * Unbinds a channel handler. [notifications.channel.register]
         * QUIRK: named `unbindChannel` — `unbind` collides with
         * `NSObject.unbind(_:)` selector in JSExport.
         */
        unbindChannel(channelId: string): unknown;
    };
    /** Filter contributor sub-bridge (requires manifest `notifications.filter` contribution). */
    filters: {
        /** Registers a filter evaluator. [notifications.filter.register] */
        register(filterId: string, evaluator: (notification: AnyJSONValue) => AnyJSONValue | Promise<AnyJSONValue>): unknown;
        /** Unregisters a filter. [notifications.filter.register] */
        unregister(filterId: string): unknown;
    };
}
/**
 * Inbound mirror of fn-97 (fn-98): external messages → IngressPipeline →
 * parsed intents → handlers. Promise methods route through the fn-89
 * Invoker; read-shaped denials are timing-padded (50ms ± 10%).
 *
 * @since fn-98
 */
export interface InputAPI {
    /** Subscribes to inbound messages on an own channel (SYNC handle). [input.subscribe.messages] */
    onMessage(channelId: string, handler: (message: AnyJSONValue) => void): SubscriptionHandle;
    /** Subscribes to own-registered intents (SYNC handle). [input.subscribe.intents] */
    onIntent(intentId: string, handler: (intent: AnyJSONValue) => void): SubscriptionHandle;
    /** Subscribes to notification replies (SYNC handle). [input.subscribe.messages] */
    onNotificationReply(handler: (reply: AnyJSONValue) => void): SubscriptionHandle;
    /** Recent messages (hard ceiling 1000 with `truncated` flag). [input.subscribe.messages] */
    recent(channelId: string, filter?: AnyJSONValue): Promise<AnyJSONValue>;
    /** Replies to an inbound message. [input.reply] */
    reply(handle: AnyJSONValue, body: AnyJSONValue, attachments?: BlobRef[]): Promise<AnyJSONValue>;
    /** Replies correlated to an outbound notification. [input.reply] */
    replyToNotification(correlationId: string, body: AnyJSONValue, attachments?: BlobRef[]): Promise<AnyJSONValue>;
    /** Lists visible channels. [input.subscribe.messages] */
    listChannels(): Promise<AnyJSONValue[]>;
    /** Seeds the reply map for free-form correlation. [input.reply] */
    recordOutboundForReplyMap(params: AnyJSONValue): Promise<AnyJSONValue>;
    /** Delivers ingress for an owned channel. [input.channel.register] */
    deliverIngress(params: AnyJSONValue): Promise<AnyJSONValue>;
    /** Channel contributor sub-bridge. */
    channels: {
        /** Registers a channel definition + handlers. [input.channel.register] */
        register(definition: AnyJSONValue, handlers: AnyJSONValue): Promise<AnyJSONValue>;
        /**
         * Unregisters a channel definition. [input.channel.register]
         * QUIRK: named `unregisterChannel` (mirrors the fn-97 `unbindChannel`
         * JSExport selector-clash pattern).
         */
        unregisterChannel(channelDefId: string): Promise<AnyJSONValue>;
    };
    /** Parser contributor sub-bridge. */
    parsers: {
        /** Registers a parser. [input.parser.register] */
        register(parserId: string, parseFn: (message: AnyJSONValue) => AnyJSONValue | Promise<AnyJSONValue>): Promise<AnyJSONValue>;
        /** Unregisters a parser. [input.parser.register] */
        unregister(parserId: string): Promise<AnyJSONValue>;
    };
    /** Intent contributor sub-bridge. */
    intents: {
        /** Registers an intent handler. [input.intent.register] */
        register(intentId: string, handler: (intent: AnyJSONValue) => void | Promise<void>): Promise<AnyJSONValue>;
        /** Unregisters an intent. [input.intent.register] */
        unregister(intentId: string): Promise<AnyJSONValue>;
    };
    /** Auth-strategy contributor sub-bridge. */
    auth: {
        /** Registers an auth strategy. [input.auth.register] */
        register(authId: string, strategy: AnyJSONValue): Promise<AnyJSONValue>;
        /** Unregisters an auth strategy. [input.auth.register] */
        unregister(authId: string): Promise<AnyJSONValue>;
    };
}
/** Inbound HTTP response an inbound route handler may return. */
export interface WebhookHTTPResponse {
    /** HTTP status code. */
    status: number;
    /** Response headers. */
    headers?: Record<string, string>;
    /** Response body. */
    body?: string;
}
/**
 * Bidirectional HTTPS webhook surface (fn-99/fn-118). Engine-direct ingress
 * (NOT routed through the fn-89 Invoker). There is NO `replay` on the JS
 * bridge — replay is admin-only (AD-FN99-05).
 *
 * @since fn-99
 */
export interface WebhookAPI {
    /**
     * Registers an inbound route. Handler may return a sync
     * WebhookHTTPResponse or a Promise of one.
     * [webhook.route.register; unsigned routes additionally need
     * webhook.route.register.unsigned]
     */
    registerRoute(spec: AnyJSONValue, handler: (request: AnyJSONValue) => WebhookHTTPResponse | Promise<WebhookHTTPResponse>): Promise<string>;
    /** Unregisters a route (owner-scoped; missing/foreign collapse to WEBHOOK_UNKNOWN_ROUTE_ID). */
    unregisterRoute(handleId: string): Promise<void>;
    /**
     * Sends an outbound webhook, awaiting the eventual durable retry terminal
     * (two-phase). [webhook.outbound.send]
     */
    send(request: AnyJSONValue): Promise<AnyJSONValue>;
    /** Enqueues durable outbound delivery. Returns an outgoingHandleId. [webhook.outbound.send] */
    enqueue(request: AnyJSONValue): Promise<string>;
    /** Current tunnel status/public URL (never null). [webhook.tunnel.read, fn-118] */
    currentPublicURL(): Promise<AnyJSONValue>;
    /** Delivery log rows for an owned/granted route. [webhook.log.read] */
    deliveries(routeHandleId: string, limit?: number): Promise<AnyJSONValue[]>;
}
/**
 * Engine-direct LLM verbs + contributor registries (fn-100). Permission is
 * enforced at facade ingress; audit rides lifecycle events + durable usage
 * rows (no action receipts for LLM verbs in v1).
 *
 * QUIRK: the JS surface exposes `providers` / `preprocessors` /
 * `postprocessors` / `routers` sub-objects; the Swift export flattens these
 * to `registerProvider` etc. Preprocessor/postprocessor/router `register`
 * are SYNCHRONOUS (in-memory binding); provider `register` is async
 * (durable persistence).
 *
 * @since fn-100
 */
export interface LLMAPI {
    /** Completion. [llm.complete] */
    complete(params: AnyJSONValue): Promise<AnyJSONValue>;
    /** Streaming completion — resolves to a result + cancel pair. [llm.stream] */
    stream(params: AnyJSONValue): Promise<{
        result: AnyJSONValue;
        cancel: () => void;
    }>;
    /** Embeddings. [llm.embed] */
    embed(params: AnyJSONValue): Promise<number[][]>;
    /** Vision completion. [llm.vision] */
    vision(params: AnyJSONValue): Promise<AnyJSONValue>;
    /** Agent loop. [llm.agent] */
    agent(params: AnyJSONValue): Promise<AnyJSONValue>;
    /** Usage report. [llm.ledger.read] */
    usage(params: {
        forPlugin?: string;
        range?: AnyJSONValue;
    }): Promise<AnyJSONValue>;
    /** Provider contributor registry. */
    providers: {
        /** [llm.provider.register] — async (durable). */
        register(spec: AnyJSONValue): Promise<{
            id: string;
        }>;
        unregister(params: {
            id: string;
        }): Promise<void>;
    };
    /** Preprocessor contributor registry. */
    preprocessors: {
        /** [llm.preprocessor.register] — SYNC (in-memory). */
        register(spec: AnyJSONValue): {
            id: string;
        };
        unregister(params: {
            id: string;
        }): Promise<void>;
    };
    /** Postprocessor contributor registry. */
    postprocessors: {
        /** [llm.postprocessor.register] — SYNC (in-memory). */
        register(spec: AnyJSONValue): {
            id: string;
        };
        unregister(params: {
            id: string;
        }): Promise<void>;
    };
    /** Router contributor registry. */
    routers: {
        /** [llm.router.register] — SYNC (in-memory). */
        register(params: {
            rule: AnyJSONValue;
        }): {
            id: string;
        };
        unregister(params: {
            id: string;
        }): Promise<void>;
    };
}
/**
 * Author-declared multi-step plans (fn-101), dispatched through the fn-89
 * Invoker with caller-declared scopes.
 * @since fn-101
 */
export interface RecipesAPI {
    /** Registers a recipe definition. [recipes.register] */
    register(spec: AnyJSONValue): Promise<AnyJSONValue>;
    /** Unregisters by ref or handle. [recipes.register] */
    unregister(refOrHandle: AnyJSONValue): Promise<void>;
    /** Runs a recipe. Returns a run handle. [recipes.run] */
    run(params: {
        recipeRef: string;
        args?: AnyJSONValue;
        options?: AnyJSONValue;
    }): Promise<AnyJSONValue>;
    /** Lists visible recipes (no scope required). */
    list(params?: {
        filter?: AnyJSONValue;
    }): Promise<{
        recipes: AnyJSONValue[];
    }>;
    /** Gets a recipe definition, or null (no scope required). */
    get(refOrParams: AnyJSONValue): Promise<{
        recipe: AnyJSONValue | null;
    }>;
    /** User-trigger contributor sub-bridge. */
    triggers: {
        /** Registers a recipe trigger contribution. */
        register(contribution: AnyJSONValue): Promise<AnyJSONValue>;
        /** Unregisters a trigger. */
        unregister(key: string): Promise<void>;
    };
}
/**
 * Sequence (linear / LLM-agent multi-step) runs (fn-101).
 * @since fn-101
 */
export interface SequencesAPI {
    /** Registers a sequence definition. [sequences.register] */
    register(spec: AnyJSONValue): Promise<AnyJSONValue>;
    /** Unregisters by ref or handle. [sequences.register] */
    unregister(refOrHandle: AnyJSONValue): Promise<void>;
    /** Runs a sequence. Returns a run handle. [sequences.run] */
    run(params: {
        sequenceRef: string;
        args?: AnyJSONValue;
        options?: AnyJSONValue;
    }): Promise<AnyJSONValue>;
    /** Resumes a paused/awaiting run. [sequences.run] */
    resume(params: {
        runId: string;
    }): Promise<AnyJSONValue>;
    /** Cancels a run. [sequences.run] */
    cancel(params: {
        runId: string;
    }): Promise<void>;
    /** QUIRK: v1 reserved — ALWAYS rejects `notSupportedV1`. */
    list(): Promise<never>;
    /** QUIRK: v1 reserved — ALWAYS rejects `notSupportedV1`. */
    get(refOrParams: AnyJSONValue): Promise<never>;
}
/**
 * Virtual filesystem / transfer-strategy provider registration.
 *
 * QUIRK: BOTH methods throw `NOT_AVAILABLE_FOR_JS_PLUGINS` for JavaScript
 * plugins — this namespace is only functional for core-swift plugins. It is
 * typed here so the surface matches the host export.
 */
export interface FileSystemAPI {
    /** Core-swift only; throws for JS plugins. */
    registerProvider(config: AnyJSONValue): undefined;
    /** Core-swift only; throws for JS plugins. */
    registerTransferStrategyProvider(config: AnyJSONValue): undefined;
}
//# sourceMappingURL=namespaces-core-plugins.d.ts.map

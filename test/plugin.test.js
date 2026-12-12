/*
 * Smoke test: the plugin loads against a stub Signal K server app, exposes the
 * interface the server expects, and starts and stops without throwing.
 *
 * This is deliberately offline — nothing here talks to a PostgSail instance.
 */

const test = require("node:test");
const assert = require("node:assert");

const pluginFactory = require("../index.js");
const pkg = require("../package.json");

/** Minimal stand-in for the Signal K server `app` object. */
function stubApp() {
  const calls = { debug: [], error: [], status: [] };
  return {
    calls,
    config: { version: "2.30.0", configPath: "/tmp/signalk-postgsail-test" },
    selfContext: "vessels.urn:mrn:imo:mmsi:000000000",
    getSelfPath: () => undefined,
    debug: (...args) => calls.debug.push(args.join(" ")),
    error: (...args) => calls.error.push(args.join(" ")),
    setPluginStatus: (msg) => calls.status.push(msg),
    setPluginError: (msg) => calls.status.push(msg),
    setProviderStatus: (msg) => calls.status.push(msg),
    setProviderError: (msg) => calls.status.push(msg),
    handleMessage: () => {},
    subscriptionmanager: { subscribe: () => {} },
    streambundle: { getSelfBus: () => ({ forEach: () => () => {} }) },
    savePluginOptions: (_options, cb) => cb && cb(),
    readPluginOptions: () => ({ configuration: {} }),
    registerPutHandler: () => {},
  };
}

test("exports a factory that builds a plugin object", () => {
  assert.strictEqual(typeof pluginFactory, "function");
  const plugin = pluginFactory(stubApp());
  assert.strictEqual(typeof plugin, "object");
});

test("exposes the plugin interface the server requires", () => {
  const plugin = pluginFactory(stubApp());
  assert.strictEqual(typeof plugin.id, "string");
  assert.ok(plugin.id.length > 0, "plugin.id must not be empty");
  assert.strictEqual(typeof plugin.name, "string");
  assert.ok(plugin.name.length > 0, "plugin.name must not be empty");
  assert.strictEqual(typeof plugin.description, "string");
  assert.strictEqual(typeof plugin.start, "function");
  assert.strictEqual(typeof plugin.stop, "function");
});

test("plugin id matches the npm package name", () => {
  const plugin = pluginFactory(stubApp());
  assert.strictEqual(
    plugin.id,
    pkg.name,
    "the server keys plugin config by id; it has to match the package name",
  );
});

test("publishes a JSON schema with a required token", () => {
  const plugin = pluginFactory(stubApp());
  assert.strictEqual(typeof plugin.schema, "object");
  assert.strictEqual(plugin.schema.type, "object");
  assert.strictEqual(typeof plugin.schema.properties, "object");
  assert.ok(
    Array.isArray(plugin.schema.required),
    "schema.required should list the mandatory settings",
  );
  assert.ok(
    plugin.schema.required.includes("token"),
    "the plugin cannot submit anything without a token",
  );
  for (const [key, prop] of Object.entries(plugin.schema.properties)) {
    assert.ok(prop.type, `schema property ${key} needs a type`);
  }
  for (const key of plugin.schema.required) {
    assert.ok(
      key in plugin.schema.properties,
      `schema.required names ${key}, which is not a property`,
    );
  }
});

test("refuses to start without a token instead of throwing", () => {
  const app = stubApp();
  const plugin = pluginFactory(app);
  assert.doesNotThrow(() => plugin.start({}));
  assert.ok(
    app.calls.error.some((msg) => /token/i.test(msg)),
    "starting without a token should be reported through app.error",
  );
});

test("stop() is safe before a successful start", () => {
  const plugin = pluginFactory(stubApp());
  plugin.start({});
  assert.doesNotThrow(() => plugin.stop());
});

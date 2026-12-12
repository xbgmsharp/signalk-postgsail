/*
 * Guards the Signal K AppStore metadata in package.json.
 *
 * The AppStore reads these fields to build the plugin card and detail page.
 * A missing keyword or an icon left out of the npm tarball is invisible until
 * someone browses the store, so it is checked here instead.
 *
 * Reference: Signal K server docs, "Publishing to The AppStore".
 */

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const pkg = require("../package.json");

// Categories the AppStore knows about. Anything else is silently ignored.
const VALID_CATEGORIES = [
  "signalk-category-chart-plotters",
  "signalk-category-nmea-2000",
  "signalk-category-nmea-0183",
  "signalk-category-instruments",
  "signalk-category-hardware",
  "signalk-category-ais",
  "signalk-category-notifications",
  "signalk-category-digital-switching",
  "signalk-category-utility",
  "signalk-category-cloud",
  "signalk-category-weather",
  "signalk-category-database",
  "signalk-category-deprecated",
];

const MIN_ICON_PX = 128;

/** Width/height of a PNG, read straight out of the IHDR chunk. */
function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.ok(buf.length > 24, `${file} is too small to be a PNG`);
  assert.strictEqual(
    buf.toString("ascii", 12, 16),
    "IHDR",
    `${file} is not a valid PNG`,
  );
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** True when `files` in package.json ships the given package-relative path. */
function shippedToNpm(relPath) {
  const entries = pkg.files || [];
  if (entries.length === 0) return true; // no whitelist, .npmignore decides
  return entries.some((entry) => {
    const clean = entry.replace(/^\.\//, "");
    if (clean === relPath) return true;
    const asDir = clean.endsWith("/") ? clean : `${clean}/`;
    return relPath.startsWith(asDir);
  });
}

test("declares the plugin keyword the AppStore requires", () => {
  assert.ok(
    Array.isArray(pkg.keywords),
    "package.json needs a keywords array",
  );
  assert.ok(
    pkg.keywords.includes("signalk-node-server-plugin"),
    "without signalk-node-server-plugin the plugin never appears in the AppStore",
  );
});

test("lists at least one category, and only real ones", () => {
  const categories = pkg.keywords.filter((k) =>
    k.startsWith("signalk-category-"),
  );
  assert.ok(
    categories.length > 0,
    "with no category keyword the plugin is missing from every AppStore category filter",
  );
  for (const category of categories) {
    assert.ok(
      VALID_CATEGORIES.includes(category),
      `${category} is not an AppStore category`,
    );
  }
});

test("ships an app icon of at least 128x128", () => {
  const icon = pkg.signalk && pkg.signalk.appIcon;
  assert.ok(icon, "signalk.appIcon is unset, so the card falls back to a monogram");

  const iconPath = path.join(root, icon);
  assert.ok(fs.existsSync(iconPath), `${icon} is declared but missing on disk`);
  assert.ok(shippedToNpm(icon), `${icon} is not covered by the files whitelist`);

  const ext = path.extname(icon).toLowerCase();
  assert.ok([".png", ".svg"].includes(ext), "the icon must be a PNG or an SVG");

  if (ext === ".png") {
    const { width, height } = pngSize(iconPath);
    assert.ok(
      width >= MIN_ICON_PX && height >= MIN_ICON_PX,
      `icon is ${width}x${height}, the AppStore wants at least ${MIN_ICON_PX}x${MIN_ICON_PX}`,
    );
    assert.strictEqual(width, height, "the icon must be square");
  }
});

test("every declared screenshot exists and ships", () => {
  const shots = (pkg.signalk && pkg.signalk.screenshots) || [];
  for (const shot of shots) {
    assert.ok(
      fs.existsSync(path.join(root, shot)),
      `${shot} is declared but missing on disk`,
    );
    assert.ok(
      [".png", ".jpg", ".jpeg"].includes(path.extname(shot).toLowerCase()),
      `${shot} must be a PNG or JPG`,
    );
    assert.ok(
      shippedToNpm(shot),
      `${shot} is not covered by the files whitelist`,
    );
  }
  assert.ok(shots.length <= 6, "the AppStore only shows the first 6 screenshots");
});

test("companion plugins are declared the way the AppStore expects", () => {
  const signalk = pkg.signalk || {};
  for (const key of ["requires", "recommends"]) {
    if (signalk[key] === undefined) continue;
    assert.ok(Array.isArray(signalk[key]), `signalk.${key} must be an array`);
    for (const name of signalk[key]) {
      assert.strictEqual(
        typeof name,
        "string",
        `signalk.${key} holds npm package names`,
      );
    }
  }
  assert.strictEqual(
    pkg.peerDependencies,
    undefined,
    "companion plugins belong in signalk.requires/recommends, not peerDependencies",
  );
});

test("names an author for the AppStore card", () => {
  const author = pkg.author;
  assert.ok(author, "without an author the AppStore falls back to the npm publisher");
  if (typeof author === "object") {
    assert.ok(author.name, "an author object needs a name key");
  }
});

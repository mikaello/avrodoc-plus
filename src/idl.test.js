import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/avrodoc-plus.js", import.meta.url));
const supportsIdl = Number(process.versions.node.split(".")[0]) >= 24;

function setup(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), "avrodoc-idl-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));

  mkdirSync(path.join(cwd, "schemas", "nested"), { recursive: true });
  mkdirSync(path.join(cwd, "imports", "types"), { recursive: true });
  mkdirSync(path.join(cwd, "imports", "other"));
  writeFileSync(path.join(cwd, "schemas", "json.avsc"), '"boolean"');
  writeFileSync(
    path.join(cwd, "schemas", "nested", "telemetry.avdl"),
    `@namespace("example")
    protocol Telemetry {
      import idl "reading.avdl";
      /** Submit a reading. */
      boolean submit(Reading reading);
    }`,
  );
  writeFileSync(
    path.join(cwd, "imports", "types", "reading.avdl"),
    "namespace example; record Reading { long value; }",
  );

  return {
    run: (...args) =>
      spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" }),
    readOutput: () => readFileSync(path.join(cwd, "docs.html"), "utf8"),
  };
}

test("directory scans without --idl keep using JSON only", (t) => {
  const { run, readOutput } = setup(t);
  const result = run("--input", "schemas", "--output", "docs.html");

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /WASI/);
  assert.match(readOutput(), /boolean<\/h1>/);
  assert.doesNotMatch(readOutput(), /Telemetry/);
});

test(
  "--idl mixes nested IDL with JSON and accepts repeated --idl-import-dir flags",
  { skip: !supportsIdl },
  (t) => {
    const { run, readOutput } = setup(t);
    const result = run(
      "--input",
      "schemas",
      "--idl",
      "--idl-import-dir",
      "imports/other",
      "--idl-import-dir",
      "imports/types",
      "--output",
      "docs.html",
    );

    assert.equal(result.status, 0, result.stderr);
    const html = readOutput();
    assert.match(html, /boolean<\/h1>/);
    assert.match(html, /data-route="#\/schema\/example\.Telemetry"/);
    assert.match(html, /data-route="#\/schema\/example\.Reading"/);
    assert.match(html, /Submit a reading\./);
  },
);

test(
  "explicit IDL files compile without --idl and report import errors",
  { skip: !supportsIdl },
  (t) => {
    const { run, readOutput } = setup(t);
    const filename = "schemas/nested/telemetry.avdl";
    const invalid = run(filename, "--ignore-invalid", "--output", "docs.html");
    assert.equal(invalid.status, 1, invalid.stderr);
    assert.match(
      invalid.stderr,
      /Could not compile Avro IDL file schemas\/nested\/telemetry\.avdl/,
    );
    assert.match(invalid.stderr, /reading\.avdl/);
    assert.throws(readOutput, { code: "ENOENT" });

    const valid = run(
      filename,
      "--idl-import-dir",
      "imports/types",
      "--output",
      "docs.html",
    );
    assert.equal(valid.status, 0, valid.stderr);
    assert.match(readOutput(), /data-route="#\/schema\/example\.Telemetry"/);
  },
);

test(
  "IDL on older Node.js versions reports the runtime requirement",
  { skip: supportsIdl },
  (t) => {
    const { run } = setup(t);
    const result = run("--idl", "--input", "schemas", "--output", "docs.html");

    assert.equal(result.status, 1, result.stderr);
    assert.match(
      result.stderr,
      /Avro IDL support requires Node\.js 24 or newer/,
    );
  },
);

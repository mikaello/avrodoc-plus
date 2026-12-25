import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
import { createAvroDoc } from "./avrodoc.js";
import {
  extractTypeInfo,
  sortSchemataDependencyOrder,
} from "./schema_order.js";
import { buildAvroDocContext } from "./schema_parser.js";

function fixture(name) {
  return fileURLToPath(
    new URL(`./fixtures/dotted-names/${name}.avsc`, import.meta.url),
  );
}

async function documentRoutes(t, file) {
  const directory = await mkdtemp(join(tmpdir(), "avrodoc-dotted-names-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const output = join(directory, "out.html");

  await createAvroDoc("Dotted names", [], [file], output);

  const { document } = parseHTML(await readFile(output, "utf8"));
  return [...document.querySelectorAll("section[data-route]")].map((section) =>
    section.getAttribute("data-route"),
  );
}

for (const [name, title] of [
  [
    "empty-namespace",
    'types nested in a dotted name ignore its "namespace": ""',
  ],
  [
    "other-namespace",
    "types nested in a dotted name ignore the enclosing namespace",
  ],
]) {
  test(title, async (t) => {
    const file = fixture(name);

    const routes = await documentRoutes(t, file);

    const codeRoutes = routes.filter((route) => route.endsWith("Code"));
    assert.ok(codeRoutes.length > 0, "Code is documented");
    for (const route of codeRoutes) {
      assert.ok(
        route.endsWith("/com.example.Code"),
        `Code is documented under com.example, not at ${route}`,
      );
    }
    const { defined, referenced } = extractTypeInfo(
      JSON.parse(await readFile(file, "utf8")),
    );
    assert.ok(defined.has("com.example.Code"));
    assert.deepEqual([...referenced], []);
  });
}

test("a protocol fullname supplies the namespace for its types and messages", () => {
  const json = {
    protocol: "com.example.P",
    types: [{ type: "enum", name: "Code", symbols: ["X"] }],
    messages: {
      getCode: { request: [], response: "com.example.Code" },
      echo: { request: [{ name: "code", type: "Code" }], response: "Code" },
    },
  };

  const context = buildAvroDocContext([{ filename: "p.avpr", json }]);
  assert.ok(context.by_qualified_name["com.example.Code"]);
  assert.equal(context.protocols[0].namespace, "com.example");
});

test("dependency scanning ignores a conflicting namespace on a dotted protocol", () => {
  const { defined, referenced } = extractTypeInfo({
    protocol: "com.example.P",
    namespace: "org.other",
    types: [{ type: "enum", name: "Code", symbols: ["X"] }],
    messages: {
      lookup: { request: [{ name: "key", type: "Key" }], response: "Code" },
    },
  });

  assert.deepEqual([...defined], ["com.example.Code"]);
  assert.deepEqual([...referenced], ["com.example.Key"]);
});

test("protocol name metadata does not change cross-file dependencies", () => {
  const protocol = {
    filename: "p.avpr",
    json: {
      protocol: "P",
      namespace: "com.example",
      name: "metadata.Other",
      types: [{ type: "fixed", name: "Key", size: 1 }],
      messages: {
        lookup: { request: [{ name: "key", type: "Key" }], response: "Code" },
      },
    },
  };
  const code = {
    filename: "code.avsc",
    json: { type: "enum", name: "com.example.Code", symbols: ["X"] },
  };

  const sorted = sortSchemataDependencyOrder([protocol, code]);
  assert.equal(sorted[0], code);
  assert.deepEqual(
    [...extractTypeInfo(protocol.json).defined],
    ["com.example.Key"],
  );
  assert.doesNotThrow(() => buildAvroDocContext(sorted));
});

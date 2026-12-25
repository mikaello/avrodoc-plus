import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
import { createAvroDoc } from "./avrodoc.js";
import { extractTypeInfo } from "./schema_order.js";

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

import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
import { createAvroDoc } from "./avrodoc.js";

const fixture = fileURLToPath(
  new URL("./fixtures/empty-namespace/outer.avsc", import.meta.url),
);

test('treats "namespace": "" as the null namespace', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "avrodoc-empty-namespace-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const output = join(directory, "out.html");

  await createAvroDoc("Empty namespace", [], [fixture], output);

  const { document } = parseHTML(await readFile(output, "utf8"));
  assert.ok(
    document.querySelector('section[data-route="#/schema/Code"]'),
    "Code is documented under the null namespace",
  );
  assert.equal(
    document.querySelector('section[data-route="#/schema/com.example.Code"]'),
    null,
    "Code does not take the enclosing namespace",
  );
  const outer = document.querySelector('section[data-route="#/schema/Outer"]');
  const field = [...outer.querySelectorAll("tbody tr")].find(
    (row) => row.querySelector(".field")?.textContent.trim() === "b",
  );
  const link = field.querySelector(".type a");
  assert.doesNotMatch(link.getAttribute("href"), /com\.example\.Code/);
  const code = [...document.querySelectorAll("section[data-route]")].find(
    (section) =>
      section.getAttribute("data-route") === link.getAttribute("href"),
  );
  assert.ok(code, "the Code link resolves to a documentation route");
  assert.equal(code.querySelector(".type-name").textContent.trim(), "Code");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAvroDocContext } from "./schema_parser.js";
import {
  extractTypeInfo,
  sortSchemataDependencyOrder,
} from "./schema_order.js";

test("arrays and maps pass on the enclosing namespace, not their own namespace attribute", () => {
  const unnamed = { namespace: "org.other" };

  const { defined, referenced } = extractTypeInfo({
    type: "record",
    name: "Outer",
    namespace: "com.example",
    fields: [
      {
        name: "list",
        type: {
          ...unnamed,
          type: "array",
          items: { type: "enum", name: "Code", symbols: ["X"] },
        },
      },
      {
        name: "byKey",
        type: {
          ...unnamed,
          type: "map",
          values: { type: "fixed", name: "Hash", size: 16 },
        },
      },
      { name: "codes", type: { ...unnamed, type: "array", items: "Code" } },
      { name: "hashes", type: { ...unnamed, type: "map", values: "Hash" } },
    ],
  });

  assert.deepEqual([...defined].sort(), [
    "com.example.Code",
    "com.example.Hash",
    "com.example.Outer",
  ]);
  assert.deepEqual([...referenced], []);
});

test("a global Code reference does not create a cycle with namespaced Code types", () => {
  const globalCode = {
    filename: "code.avsc",
    json: { type: "enum", name: "Code", symbols: ["X"] },
  };
  const holder = {
    filename: "holder.avsc",
    json: {
      type: "record",
      name: "Holder",
      fields: [
        { name: "code", type: "Code" },
        {
          name: "item",
          type: { type: "fixed", name: "com.example.Item", size: 1 },
        },
      ],
    },
  };
  const namespacedCodes = ["com.example", "org.other"].map((namespace) => ({
    filename: namespace + ".avsc",
    json: {
      type: "record",
      namespace,
      name: "Code",
      fields: [{ name: "item", type: "com.example.Item" }],
    },
  }));

  const sorted = sortSchemataDependencyOrder([
    ...namespacedCodes,
    holder,
    globalCode,
  ]);
  assert.equal(sorted[0], globalCode);
  assert.equal(sorted[1], holder);
  assert.doesNotThrow(() => buildAvroDocContext(sorted));
});

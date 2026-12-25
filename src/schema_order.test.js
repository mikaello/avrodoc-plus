import assert from "node:assert/strict";
import { test } from "node:test";
import { extractTypeInfo } from "./schema_order.js";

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

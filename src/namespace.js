// @ts-check

/**
 * The namespace a named type passes on to the types nested in it.
 *
 * A dotted name is a fullname: its namespace is the part before the last dot,
 * and any "namespace" attribute is ignored.
 *
 * @param {any} schema
 * @param {string | null | undefined} namespace the enclosing namespace
 * @returns {string | null | undefined}
 */
function effectiveNamespace(schema, namespace) {
  const name = schema.name;
  return typeof name === "string" && name.includes(".")
    ? name.slice(0, name.lastIndexOf("."))
    : (schema.namespace ?? namespace);
}

export { effectiveNamespace };

// @ts-check
/**
 * CLI usage for avrodoc-plus
 * Usage:
 * avrodoc-plus -i inputfolder -o outputfile
 * avrodoc-plus inputfile1 inputfile2... -o outputfile
 * Example:
 * avrodoc-plus -i schemata -o doc.html
 * avrodoc-plus schemata/user.avsc schemata/account.avsc -o userdoc.html
 */

import { createAvroDoc } from "./avrodoc.js";
import fs from "fs";
import { parseArgs } from "node:util";

const usage = `USAGE:
    avrodoc-plus [FLAGS] [OPTIONS] [AVRO FILES...]

FLAGS:
        --ignore-invalid          Skip input files with invalid Avro JSON.

OPTIONS:
    -i, --input <folder>          Recursively scan a folder for .avsc files.
    -o, --output <file>           The file where the generated doc should be written to
        --title <title>           The title that will be used in the generated HTML page, defaults to "Avrodoc".
    -s, --style <file>            Your own CSS file, used to override specific styles of your generated page
        --annotation-fields <f>   Comma-separated list of annotation keys to show in field tables.
                                  Defaults to "logicalType,aliases,order".

AVRO IDL OPTIONS (Node.js 24+):
        --idl                     Include .avdl files in the --input scan.
        --idl-import-dir <folder> Extra directory to search when an Avro IDL import
                                  can't be resolved relative to the importing file.
                                  May be repeated.

ARGS:
    <AVRO FILES>...               Individual .avsc, .avpr, or .avdl files.

EXAMPLES:
    avrodoc-plus --ignore-invalid --input ./schemas --output avrodoc.html --title "My First Avrodoc"

    avrodoc-plus --output avro.html --style my-styles.css avro_schema1.avsc avro_schema2.avsc avro_schema3.avsc
`;

const { values: argv, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    help: { type: "boolean", short: "h", default: false },
    output: { type: "string", short: "o" },
    input: { type: "string", short: "i" },
    title: { type: "string" },
    style: { type: "string", short: "s" },
    "ignore-invalid": { type: "boolean", default: false },
    idl: { type: "boolean", default: false },
    "idl-import-dir": { type: "string", multiple: true },
    "annotation-fields": { type: "string" },
  },
});

if (argv.help || (positionals.length === 0 && !argv.input && !argv.output)) {
  console.log(usage);
  process.exit(0);
}

/** @type {string[]} */
let inputFiles = [];

if (argv.input) {
  console.debug("Collecting Avro files from root folder", argv.input);
  inputFiles = inputFiles.concat(collectInputFiles(argv.input, argv.idl));
}

if (positionals.length > 0) {
  console.debug("Using passed arguments as inputfiles...");
  inputFiles = inputFiles.concat(positionals);
}

const outputFile = argv.output;
const pageTitle = argv.title;
const extraCssFile = argv.style;
const ignoreInvalidSchemas = Boolean(argv["ignore-invalid"]);
const annotationFields = argv["annotation-fields"]
  ? argv["annotation-fields"].split(",").map((f) => f.trim())
  : undefined;

if (inputFiles.length === 0) {
  console.error(
    'Missing input schemata, either specify a folder with "--input" or individual AVRO files. Specify "--help" to see usage.',
  );
  process.exit(1);
} else if (outputFile == null) {
  console.error(
    'Missing output file, specify with "--output" where the resulting HTML should go. Specify "--help" to see usage.',
  );
  process.exit(1);
}

try {
  await createAvroDoc(
    pageTitle ?? "Avrodoc",
    extraCssFile ? [extraCssFile] : [],
    inputFiles,
    outputFile,
    ignoreInvalidSchemas,
    annotationFields,
    { importDirs: argv["idl-import-dir"] },
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}

//private stuff

/**
 * Recursively collect .avsc files and optionally .avdl files.
 * @param {string} folder
 * @param {boolean} includeIdl
 * @returns {string[]}
 */
function collectInputFiles(folder, includeIdl) {
  const files = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = folder + "/" + entry.name;
    if (entry.isDirectory()) {
      files.push(...collectInputFiles(file, includeIdl));
    } else if (
      entry.isFile() &&
      (file.endsWith(".avsc") || (includeIdl && file.endsWith(".avdl")))
    ) {
      files.push(file);
    }
  }
  return files;
}

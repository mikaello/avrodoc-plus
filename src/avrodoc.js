// @ts-check
/**
 * Main avrodoc(-plus) module
 */

import { topLevelHTML } from "./static_content.js";
import fs from "fs";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

/**
 * @param {string} title the main title of the generated Avrodoc page
 * @param {Array<string>} extra_css_files an array with extra plain CSS files to be appended
 * @param {Array<string>} inputfiles an array with resolved filenames to be read and parsed and eventually added to the avrodoc
 * @param {string} outputfile the html file that should be written
 * @param {boolean} [ignoreInvalid] whether to ignore invalid JSON files
 * @param {string[]} [annotationFields] allowlist of annotation keys to show in field tables
 * @param {{ importDirs?: string[] }} [idlOptions] additional directories for resolving IDL imports
 * @returns {Promise<void>}
 */
async function createAvroDoc(
  title,
  extra_css_files,
  inputfiles,
  outputfile,
  ignoreInvalid,
  annotationFields,
  { importDirs } = {},
) {
  console.debug(`Creating ${outputfile} from `, inputfiles);
  const avdl = inputfiles.some((filename) => filename.endsWith(".avdl"))
    ? await loadIdlCompiler()
    : undefined;
  /** @type {Array<{filename: string, json: unknown}>} */
  const schemata = [];
  for (const filename of inputfiles) {
    if (avdl && filename.endsWith(".avdl")) {
      try {
        const { documents, warnings } = await avdl.compileIdlDocuments(
          path.resolve(filename),
          { displayFilename: filename, importDirs },
        );
        for (const warning of warnings) {
          console.warn(warning.rendered || warning.message);
        }
        schemata.push(...documents);
      } catch (error) {
        if (!(error instanceof avdl.AvdlCompileError)) throw error;
        for (const warning of error.warnings) {
          console.warn(warning.rendered || warning.message);
        }
        throw new Error(
          `Could not compile Avro IDL file ${filename}\n${error.rendered || error.message}`,
          { cause: error },
        );
      }
    } else {
      const json = readJSON(filename, ignoreInvalid);
      if (json != null) schemata.push({ json, filename });
    }
  }

  const html = await topLevelHTML(title, extra_css_files, {
    inline: true,
    schemata,
    annotationFields,
  });
  return await writeAvroDoc(outputfile, html);
}

async function loadIdlCompiler() {
  if (Number(process.versions.node.split(".")[0]) < 24) {
    throw new Error("Avro IDL support requires Node.js 24 or newer.");
  }
  try {
    // @ts-ignore npm omits this optional package on Node.js 22.
    return await import("@mikaello/avdl-wasi");
  } catch (error) {
    if (!(
      error instanceof Error &&
      "code" in error &&
      error.code === "ERR_MODULE_NOT_FOUND"
    )) {
      throw error;
    }
    throw new Error(
      "Avro IDL support requires @mikaello/avdl-wasi. Reinstall @mikaello/avrodoc-plus with optional dependencies enabled.",
      { cause: error },
    );
  }
}

/**
 * @param {string} output
 * @param {string} html
 * @returns {Promise<void>}
 */
async function writeAvroDoc(output, html) {
  if (output.indexOf("/") > -1) {
    let outFolder = path.resolve(
      process.cwd(),
      output.substring(0, output.lastIndexOf("/")),
    );
    if (!fs.existsSync(outFolder)) {
      await mkdir(outFolder);
    }
  }
  await writeFile(output, html);
  console.log("Avrodoc saved to " + output);
}

/**
 * Reads in the given file and parses as json
 * @param {string} filename to be read
 * @param {boolean} [ignoreInvalid] should we ignore invalid JSON files
 * @returns {any | undefined} parsed AVRO or undefined if invalid and ignoring
 */
function readJSON(filename, ignoreInvalid) {
  let json, parsed;
  console.debug("Parsing ", filename);
  json = fs.readFileSync(path.resolve(process.cwd(), filename), "utf-8");
  try {
    parsed = JSON.parse(json);
  } catch {
    console.error("Not a valid JSON file: " + filename);
    if (ignoreInvalid) {
      return;
    }
    process.exit(1);
  }
  return parsed;
}

export { createAvroDoc };

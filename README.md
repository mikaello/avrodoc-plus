# avrodoc-plus

[![npm](https://img.shields.io/npm/v/@mikaello/avrodoc-plus.svg?style=flat-square)](https://www.npmjs.com/package/@mikaello/avrodoc-plus)

avrodoc-plus is a documentation tool for [Apache Avro](http://avro.apache.org/) schemas.

This project originates from [ept/avrodoc](https://github.com/ept/avrodoc) -> [ckatzorke/avrodoc-plus](https://github.com/ckatzorke/avrodoc-plus) -> [leosilvadev/avrodoc-plus](https://github.com/leosilvadev/avrodoc-plus), which are all great, but received no further updates.

## Usage

```bash
npm install --global @mikaello/avrodoc-plus

avrodoc-plus -i source -o out.html
```

Or without installation:

```bash
npx @mikaello/avrodoc-plus -i source -o out.html
```

## Avro IDL (alpha)

Avro IDL support requires Node.js 24 or newer and the optional `@mikaello/avdl-wasi` dependency, which npm installs by default. It supports protocols (including RPC messages), Avro 1.12 standalone `schema` declarations, and files containing only named types.

Use `--idl` to include `.avdl` files when scanning a directory alongside `.avsc` files. Explicit `.avdl` file arguments are detected automatically.

```bash
avrodoc-plus --idl --input ./schemas --output avrodoc.html
avrodoc-plus ./schemas/events.avdl ./schemas/user.avsc --output avrodoc.html
```

Avro IDL imports are resolved relative to the importing `.avdl` file by default. Use `--idl-import-dir` when IDL imports need additional search directories, for example when shared types live in a separate directory. You can repeat the option for multiple directories.

```bash
avrodoc-plus --idl --input ./schemas --idl-import-dir ./shared --output avrodoc.html
```

IDL compilation errors stop the build. `--ignore-invalid` applies to invalid JSON input.

## Options

```text
USAGE:
    avrodoc-plus [FLAGS] [OPTIONS] [AVRO FILES...]

FLAGS:
        --ignore-invalid          Skip input files with invalid Avro JSON.

OPTIONS:
    -i, --input <folder>          Recursively scan a folder for .avsc files.
    -o, --output <file>           The file where the generated doc should be written to
        --title <title>           The title that will be used in the generated HTML page, defaults to "Avrodoc".
    -s, --style <file>            Your own CSS file, appended after the default styles to override specific styles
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
```

## Enhancements

- support for input folders
- support of schema/type search (search by namespace and/or schema/type)
- support for custom page title

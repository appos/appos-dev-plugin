#!/usr/bin/env bash
# check-compiled-freshness.sh — fn-165.4
#
# Guards plugins/appos-dev/compiled/ against BOTH desync directions using
# ONLY files in this repo (no cross-repo reads):
#
#   1. source-changed-without-regen: a hash recorded under "sources" in
#      plugins/appos-dev/compiled/manifest.json no longer matches the file
#      under plugins/appos-dev/skills/appos-plugin-dev/ — the knowledge
#      sources moved but the compiled artifacts were not regenerated.
#   2. compiled-artifact-edited-directly: a hash recorded under "artifacts"
#      no longer matches the file in plugins/appos-dev/compiled/ — someone
#      hand-edited a generated artifact (or the Desktop-owned
#      cli-chat-system-prompt.md copy) instead of regenerating.
#
# Also fails when compiled/ contains a .md file the manifest does not list
# (unaccounted drift), when the manifest itself is not parseable JSON
# (truncated / unbalanced braces — downstream tooling could not read it even
# if the hash-entry lines survived), or when the manifest root is not a JSON
# object carrying "schema": 1 — this checker implements the schema-1
# artifacts/sources semantics, so an unversioned or future-schema manifest
# must fail rather than be silently interpreted under schema-1 rules that
# schema-aware downstream tooling may not share. Hash entries are extracted
# FROM THE PARSED JSON OBJECT (not by scanning raw lines), so this gate checks exactly
# the object every downstream JSON.parse consumer sees — duplicate section
# keys resolve last-wins the same way, and a shadowed-empty "artifacts"/
# "sources" section fails the zero-count check instead of passing on stale
# raw-line matches.
#
# Beyond per-entry hashes, the manifest's key SETS must exactly equal the
# compile-input sets the generator enumerates (a dropped entry would
# otherwise silently exempt that file from the gate forever):
#   sources   == the twelve frozen Factory files under factory-inputs/.
#                These are the physical paths recorded by the Desktop generator.
#   artifacts == exactly { cli-chat-system-prompt.md,
#                plugin-factory-context.md } (the fixed pair the generator
#                writes).
# Missing, extra, or renamed keys on either side fail with a per-key diff.
#
# The manifest and every file in compiled/ are written by the AppOS-Desktop
# repo's scripts/compile-factory-context.sh (ownership: the factory context
# flows dev-plugin -> Desktop; cli-chat-system-prompt.md flows Desktop ->
# dev-plugin). Keep the paired bytes fixed for Alpha. See recovery below.
#
# Usage:
#   scripts/check-compiled-freshness.sh
#
# Exit codes:
#   0  fresh
#   1  drift detected
#   2  usage / environment error (missing manifest, no hashing tool, ...)

set -uo pipefail

recovery() {
    echo "Restore the original bytes in an isolated worktree." >&2
    echo "First run scripts/check-compiled-freshness.sh in Dev Plugin to verify exact Factory input names." >&2
    echo "Reproduce the original pair from Desktop 9c24fa200704c2cd4f8aa95b4b60d5217819491d." >&2
    echo "  scripts/compile-factory-context.sh --dev-plugin-path <physical-path> --check" >&2
    echo "The original can miss case-only changes. Also check from Desktop ba1c34c17ee4193c416c103468fb4e6ec0d52d25." >&2
    echo "  scripts/compile-factory-context.sh --dev-plugin-path <physical-path> --check" >&2
}

# Check the invocation path before cd can hide a checkout alias or its parent.
require_physical_script_path() {
    local path="$1" prefix=""
    [[ "$path" == /* ]] || path="$PWD/$path"
    path="${path#/}"
    while [[ -n "$path" ]]; do
        prefix="$prefix/${path%%/*}"
        if [[ -L "$prefix" ]]; then
            printf 'DRIFT: symbolic link in freshness checker path: %s\n' "$prefix" >&2
            return 1
        fi
        [[ "$path" == */* ]] || break
        path="${path#*/}"
    done
}

require_physical_script_path "${BASH_SOURCE[0]}" || { recovery; exit 1; }
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)" || exit 2
cd "$REPO_ROOT" || exit 2

COMPILED_DIR="plugins/appos-dev/compiled"
SKILL_DIR="plugins/appos-dev/skills/appos-plugin-dev"
MANIFEST="$COMPILED_DIR/manifest.json"

if ! command -v node >/dev/null 2>&1; then
    echo "error: node not available — required to validate Factory inputs and $MANIFEST" >&2
    recovery
    exit 2
fi

FACTORY_DIR="factory-inputs"
FACTORY_DECLARATION_DIR="$FACTORY_DIR/plugin-api"
declare -a FACTORY_MODULES=(core views namespaces namespaces-core-plugins permissions colors fonts icons)
declare -a EXPECTED_SOURCES=(
    "$FACTORY_DIR/guide.md"
    "$FACTORY_DIR/extension-api.md"
    "$FACTORY_DIR/patterns.md"
    "$FACTORY_DECLARATION_DIR/index.d.ts"
)
for name in "${FACTORY_MODULES[@]}"; do
    EXPECTED_SOURCES+=("$FACTORY_DECLARATION_DIR/$name.d.ts")
done
declare -a EXPECTED_ARTIFACTS=(
    "cli-chat-system-prompt.md"
    "plugin-factory-context.md"
)

contains() {
    local needle="$1" item
    shift
    for item in "$@"; do
        [ "$item" = "$needle" ] && return 0
    done
    return 1
}

validate_factory_snapshot() (
    local snapshot="$SKILL_DIR/$FACTORY_DIR"
    local dir rel entry
    for dir in "$REPO_ROOT" plugins plugins/appos-dev plugins/appos-dev/skills \
        "$SKILL_DIR" "$snapshot" "$SKILL_DIR/$FACTORY_DECLARATION_DIR"; do
        if [[ -L "$dir" || ! -d "$dir" ]]; then
            printf 'DRIFT: invalid Factory input directory: %s\n' "$dir" >&2
            return 1
        fi
    done
    for rel in "${EXPECTED_SOURCES[@]}"; do
        if [[ -L "$SKILL_DIR/$rel" || ! -f "$SKILL_DIR/$rel" ]]; then
            printf 'DRIFT: invalid Factory input file: %s\n' "$SKILL_DIR/$rel" >&2
            return 1
        fi
    done

    local barrel="$SKILL_DIR/$FACTORY_DECLARATION_DIR/index.d.ts"
    # Check complete lines in Node. Removing comments can join split tokens,
    # and a shell command substitution would silently discard NUL bytes.
    if ! node -e '
const source = require("node:fs").readFileSync(process.argv[1], "utf8");
if (/[\0\r\u2028\u2029]/.test(source)) process.exit(1);
const expected = process.argv.slice(2).map(name => `export * from "./${name}";`);
let inBlock = false;
let next = 0;
for (const line of source.split("\n")) {
    const text = line.trim();
    if (!inBlock && (!text || text.startsWith("//"))) continue;
    if (inBlock || text.startsWith("/*")) {
        const end = text.indexOf("*/", inBlock ? 0 : 2);
        inBlock = end < 0;
        if (!inBlock && text.slice(end + 2).trim()) process.exit(1);
        continue;
    }
    if (line !== expected[next++]) process.exit(1);
}
if (inBlock || next !== expected.length) process.exit(1);
' "$barrel" "${FACTORY_MODULES[@]}"; then
        printf 'DRIFT: unexpected Factory barrel exports or order in %s\n' "$barrel" >&2
        return 1
    fi

    # Compare actual names, including hidden entries. Case-insensitive lookups
    # can find every expected path even when a name's capitalization has drifted.
    shopt -s dotglob nullglob
    if ! contains "$snapshot" "$SKILL_DIR"/*; then
        printf 'DRIFT: Factory snapshot directory must have the exact name %q\n' "$FACTORY_DIR" >&2
        return 1
    fi
    local -a entries=("$snapshot"/* "$SKILL_DIR/$FACTORY_DECLARATION_DIR"/*)
    if (( ${#entries[@]} != ${#EXPECTED_SOURCES[@]} + 1 )); then
        printf 'DRIFT: unexpected entry in Factory snapshot: %q\n' "$snapshot" >&2
        return 1
    fi
    for entry in "${entries[@]}"; do
        rel="${entry#"$SKILL_DIR/"}"
        if ! contains "$rel" "${EXPECTED_SOURCES[@]}" "$FACTORY_DECLARATION_DIR"; then
            printf 'DRIFT: unexpected entry in Factory snapshot: %q\n' "$entry" >&2
            return 1
        fi
    done
)
if ! validate_factory_snapshot; then
    recovery
    exit 1
fi

if [[ ! -f "$MANIFEST" ]]; then
    echo "error: $MANIFEST not found" >&2
    recovery
    exit 2
fi

# Parse the manifest as JSON and emit every hash entry FROM THE PARSED OBJECT
# as "section<TAB>file<TAB>hash" lines for the shell loop below. Parsing and
# hash extraction share one JSON view, so this gate can never diverge from
# what downstream JSON.parse consumers read — a truncated manifest fails
# outright, and duplicate section keys resolve last-wins here exactly as they
# do for every other JSON consumer (a shadowed-empty section then trips the
# zero-count check below instead of passing on raw-line matches from the
# shadowed occurrence).
# node exit codes: 0 = entries on stdout; 1 = not parseable JSON;
# 3 = parseable but not the expected shape. Anything else = node blew up.
# All validation happens before any output, so on failure the captured
# output is exactly the error message.
manifest_entries="$(node -e '
const fs = require("fs");
let m;
try {
    m = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
} catch (e) {
    console.error(e.message);
    process.exit(1);
}
if (m === null || typeof m !== "object" || Array.isArray(m)) {
    console.error("manifest root is not a JSON object");
    process.exit(3);
}
if (m.schema !== 1) {
    console.error("unsupported manifest schema: expected \"schema\": 1, got " + JSON.stringify(m.schema));
    process.exit(3);
}
const out = [];
for (const section of ["artifacts", "sources"]) {
    const obj = m[section];
    if (obj === undefined) continue; // missing section -> zero-count check below
    if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
        console.error(JSON.stringify(section) + " is not a JSON object");
        process.exit(3);
    }
    for (const [rel, hash] of Object.entries(obj)) {
        if (/[\0\t\n]/.test(rel)) {
            console.error(JSON.stringify(section) + " key " + JSON.stringify(rel) + " contains a NUL, tab or newline");
            process.exit(3);
        }
        if (typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) {
            console.error(JSON.stringify(section) + " entry " + JSON.stringify(rel) + " is not a 64-char lowercase sha256 hex string");
            process.exit(3);
        }
        out.push(section + "\t" + rel + "\t" + hash);
    }
}
if (out.length > 0) process.stdout.write(out.join("\n") + "\n");
' "$MANIFEST" 2>&1)"
node_status=$?
if [[ $node_status -eq 1 ]]; then
    echo "DRIFT: $MANIFEST is not valid JSON: $manifest_entries" >&2
    recovery
    exit 1
elif [[ $node_status -eq 3 ]]; then
    echo "DRIFT: $MANIFEST is valid JSON but not the expected shape: $manifest_entries" >&2
    recovery
    exit 1
elif [[ $node_status -ne 0 ]]; then
    echo "error: node exited $node_status while parsing $MANIFEST: $manifest_entries" >&2
    exit 2
fi

sha256_of() {
    if command -v sha256sum >/dev/null 2>&1; then
        sha256sum "$1" | awk '{print $1}'
    elif command -v shasum >/dev/null 2>&1; then
        shasum -a 256 "$1" | awk '{print $1}'
    elif command -v openssl >/dev/null 2>&1; then
        openssl dgst -sha256 -r "$1" | awk '{print $1}'
    else
        echo "error: no sha256sum / shasum / openssl available" >&2
        exit 2
    fi
}

FAIL=0
artifact_count=0
source_count=0
declare -a MANIFEST_ARTIFACTS=()
declare -a MANIFEST_SOURCES=()

while IFS=$'\t' read -r section rel want; do
    case "$section" in
        artifacts)
            file="$COMPILED_DIR/$rel"
            kind="compiled artifact (edited directly, or stale vs a regen?)"
            artifact_count=$((artifact_count + 1))
            MANIFEST_ARTIFACTS+=("$rel")
            expected=("${EXPECTED_ARTIFACTS[@]}")
            ;;
        sources)
            file="$SKILL_DIR/$rel"
            kind="source (changed without regenerating compiled/)"
            source_count=$((source_count + 1))
            MANIFEST_SOURCES+=("$rel")
            expected=("${EXPECTED_SOURCES[@]}")
            ;;
        *)
            continue
            ;;
    esac

    if ! contains "$rel" "${expected[@]}"; then
        printf 'DRIFT: manifest "%s" lists unexpected "%s" — outside the generator inventory\n' "$section" "$rel" >&2
        FAIL=1
        continue
    fi
    if [[ ! -f "$file" ]]; then
        echo "DRIFT: $file is listed in $MANIFEST but missing" >&2
        FAIL=1
        continue
    fi
    got="$(sha256_of "$file")"
    if [[ "$got" != "$want" ]]; then
        echo "DRIFT: $file — $kind" >&2
        echo "  manifest sha256: $want" >&2
        echo "  actual   sha256: $got" >&2
        FAIL=1
    fi
done <<< "$manifest_entries"

if [[ $artifact_count -eq 0 || $source_count -eq 0 ]]; then
    echo "error: $MANIFEST parsed with $artifact_count artifacts / $source_count sources — manifest malformed?" >&2
    exit 2
fi

for exp in "${EXPECTED_SOURCES[@]}"; do
    if ! contains "$exp" "${MANIFEST_SOURCES[@]}"; then
        echo "DRIFT: manifest \"sources\" is missing \"$exp\" — a compile input is not covered by this gate" >&2
        FAIL=1
    fi
done
for exp in "${EXPECTED_ARTIFACTS[@]}"; do
    if ! contains "$exp" "${MANIFEST_ARTIFACTS[@]}"; then
        echo "DRIFT: manifest \"artifacts\" is missing \"$exp\" — a generated artifact is not covered by this gate" >&2
        FAIL=1
    fi
done

# Unaccounted files in compiled/ (anything .md the manifest does not list).
for f in "$COMPILED_DIR"/*.md; do
    [[ -e "$f" ]] || continue
    base="$(basename "$f")"
    if ! contains "$base" "${MANIFEST_ARTIFACTS[@]}"; then
        echo "DRIFT: $f exists in compiled/ but is not listed in $MANIFEST" >&2
        FAIL=1
    fi
done

if [[ $FAIL -ne 0 ]]; then
    echo "" >&2
    recovery
    exit 1
fi

echo "check-compiled-freshness: OK ($artifact_count artifacts, $source_count sources fresh)"
exit 0

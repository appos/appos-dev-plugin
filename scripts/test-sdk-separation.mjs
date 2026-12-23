import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const plugin = 'plugins/appos-dev';
const skill = `${plugin}/skills/appos-plugin-dev`;
const compiled = `${plugin}/compiled`;
const sdkName = '@appos.space/plugin-types';
const sdk = `node_modules/${sdkName}`;
const declarations = [
  'colors.d.ts',
  'core.d.ts',
  'fonts.d.ts',
  'globals.d.ts',
  'icons.d.ts',
  'index.d.ts',
  'namespaces-core-plugins.d.ts',
  'namespaces.d.ts',
  'permissions.d.ts',
  'views.d.ts',
];

// The original digests also pin the Factory barrel bytes and its declaration order.
const sources = {
  'factory-inputs/guide.md': 'bbdbe44a5312f951fe1a98aeda1bcb33f477e289b1c52eaa65d2d6d48aded63a',
  'factory-inputs/extension-api.md': '35d395132050fe942285b48183eb33b7b32a0e512e784bb0e591e006fd2a0c49',
  'factory-inputs/patterns.md': '375a5b984a7b3b6af06bb0fb100b6c85897a3bf6626bd2c754359d3f5a09509b',
  'factory-inputs/plugin-api/index.d.ts': '7299f52226d577aa8ad6160357a8dee2e02f90bb19a18f93ec31d605f5756b27',
  'factory-inputs/plugin-api/core.d.ts': '0fcf913b05e7276555fb1d0e656aabdb8857a12667ccb2b7951b3bff0682ae9b',
  'factory-inputs/plugin-api/views.d.ts': '323f8570fe1c0e6140b5ee1f46cf79f368dc4d920e4b14544e5bf5753ae05f1e',
  'factory-inputs/plugin-api/namespaces.d.ts': '35f7005567e13eef3bac4fea4928b88a80b07aee91f814c1a7b33ae0dd195456',
  'factory-inputs/plugin-api/namespaces-core-plugins.d.ts': '3dab53df5b1802d56bd154ffa72c2b110f5f701affe054c8c2df99837f6245c3',
  'factory-inputs/plugin-api/permissions.d.ts': '80b890f0eac15d612cd45b6892e348a16bbcd2eee2d515909583a7d25ed3c775',
  'factory-inputs/plugin-api/colors.d.ts': 'bb57988f9a884aac5688adfc3e498e92617dfae257829a78aae1ed18ae051a95',
  'factory-inputs/plugin-api/fonts.d.ts': 'a0fbe8f1c761bc1d5418ac5b15f2ba7c1bd33be14dd3a0bc3f007b84d28335e2',
  'factory-inputs/plugin-api/icons.d.ts': '67d8c54c447c0f8b5a8f28f6375dc1956b68770221ff3028c0b73d8d039b546e',
};
const artifacts = {
  'cli-chat-system-prompt.md': '912e36e2f02f15828df0356a352802c0b5b24adc74ab90b291473f65ac57ce67',
  'plugin-factory-context.md': 'fdb883933d804c95245ed677a6cce11a47b28fc369ff679cd6a884d0e373c77e',
};

function checkedPath(relative, directory = false) {
  const components = relative.split('/');
  let pathname = root;
  for (const [index, component] of components.entries()) {
    pathname = join(pathname, component);
    const entry = lstatSync(pathname);
    const needsDirectory = directory || index < components.length - 1;
    const kind = needsDirectory ? 'a non-symlink directory' : 'a regular non-symlink file';
    assert(needsDirectory ? entry.isDirectory() : entry.isFile(), `${pathname} must be ${kind}`);
  }
  return pathname;
}

function read(relative) {
  return readFileSync(checkedPath(relative));
}

function checkNames(directory, expected, suffix = '') {
  const names = readdirSync(checkedPath(directory, true)).filter((name) => name.endsWith(suffix));
  assert.deepEqual(names.sort(), [...expected].sort(), `${directory} inventory differs`);
}

function checkDigests(directory, expected) {
  for (const [name, digest] of Object.entries(expected)) {
    const relative = `${directory}/${name}`;
    const actual = createHash('sha256').update(read(relative)).digest('hex');
    assert.equal(actual, digest, `${relative} SHA-256 differs`);
  }
}

assert.equal(realpathSync(root), root, 'The checkout path must be physical');
const installed = JSON.parse(read(`${sdk}/package.json`).toString('utf8'));
assert.equal(installed.name, sdkName, 'Installed SDK package name differs');
assert.equal(installed.version, '3.0.2', 'Installed SDK must be 3.0.2');

const mirror = `${skill}/reference/plugin-api`;
const dist = `${sdk}/dist`;
checkNames(mirror, declarations, '.d.ts');
checkNames(dist, declarations, '.d.ts');
for (const name of declarations) {
  assert(read(`${mirror}/${name}`).equals(read(`${dist}/${name}`)),
    `${mirror}/${name} differs from the installed SDK`);
}

const factory = `${skill}/factory-inputs`;
checkNames(factory, ['guide.md', 'extension-api.md', 'patterns.md', 'plugin-api']);
const factoryDeclarations = Object.keys(sources)
  .filter((name) => name.startsWith('factory-inputs/plugin-api/'))
  .map((name) => basename(name));
checkNames(`${factory}/plugin-api`, factoryDeclarations);

const manifestText = read(`${compiled}/manifest.json`).toString('utf8');
const expectedManifest = JSON.stringify({ schema: 1, artifacts, sources });
assert.equal(JSON.stringify(JSON.parse(manifestText)), expectedManifest,
  'Compiled manifest schema, ordered inventory, or digests differ');
// The pinned keys and values contain no colons. Every colon must delimit a member.
assert.equal(manifestText.split(':').length, expectedManifest.split(':').length,
  'Compiled manifest contains duplicate members');

checkDigests(skill, sources);
checkDigests(compiled, artifacts);

import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import boundaries from 'eslint-plugin-boundaries';
import eslintComments from '@eslint-community/eslint-plugin-eslint-comments';

const xpathStart = '/^(xpath=|\\/\\/|\\(\\/\\/)/';

// Locator and waiting rules: apply to the core and every project.
const playwrightRestrictions = [
  {
    selector: "CallExpression[callee.property.name='waitForTimeout']",
    message: 'Use expect/auto-waiting instead of sleeping.',
  },
  {
    selector: `CallExpression[callee.property.name='locator'] > Literal[value=${xpathStart}]`,
    message: 'XPath is a last resort: use eslint-disable-next-line with "-- reason".',
  },
  {
    selector: `CallExpression[callee.property.name='locator'] > TemplateLiteral > TemplateElement:first-child[value.raw=${xpathStart}]`,
    message: 'XPath is a last resort: use eslint-disable-next-line with "-- reason".',
  },
  {
    selector: "CallExpression[callee.property.name='nth']",
    message: 'Do not use nth(): narrow down with filter/hasText.',
  },
];

const processEnvRestriction = {
  selector: "MemberExpression[object.name='process'][property.name='env']",
  message: 'Read process.env only in project.config.ts, playwright.config.ts or src/config.',
};

const defaultIgnores = [
  '**/dist/**',
  '**/node_modules/**',
  '**/.features-gen/**',
  '**/playwright-report/**',
  '**/test-results/**',
  '**/blob-report/**',
  '**/cucumber-report/**',
];

/**
 * A layer of a project: the files that belong to it and the layers it may import from.
 * Imports from packages (`@breads8988/pw-core`, `zod`, ...) are always allowed,
 * except the ones listed in `forbiddenPackages`.
 *
 * @typedef {object} Layer
 * @property {string} name
 * @property {string} pattern glob of the files in the layer, relative to the project root
 * @property {string[]} allow names of the layers it may import from (it may always import from itself)
 * @property {string[]} [forbiddenPackages] packages the layer must not import
 */

/**
 * The standard layers of a project made from `templates/project`.
 * Steps only talk to fixtures; pages know nothing about the API; the API knows nothing about the UI.
 *
 * @type {Layer[]}
 */
export const projectLayers = [
  { name: 'config', pattern: '{project.config.ts,playwright.config.ts,src/config/**}', allow: ['profile'] },
  { name: 'profile', pattern: 'src/ui-profile.ts', allow: [] },
  // schemas is its own layer (listed before api, which also matches src/api/**, so the file is
  // classified as schemas): the payload/response shape, with nothing else. data depends on it
  // for the payload type, instead of declaring its own interface; api depends on it too, but
  // data and api do not depend on each other.
  // {.ts,/**}: a single src/api/schemas.ts today, or a src/api/schemas/ folder once a project
  // outgrows one file — either way still classified as schemas, not api.
  { name: 'schemas', pattern: 'src/api/schemas{.ts,/**}', allow: [] },
  { name: 'data', pattern: 'src/data/**', allow: ['schemas'] },
  { name: 'api', pattern: 'src/api/**', allow: ['config', 'schemas'] },
  { name: 'components', pattern: 'src/components/**', allow: ['profile'] },
  { name: 'pages', pattern: 'src/pages/**', allow: ['components', 'profile', 'config'] },
  { name: 'setup', pattern: 'src/setup/**', allow: ['config', 'profile'] },
  {
    name: 'fixtures',
    pattern: 'src/fixtures/**',
    allow: ['config', 'profile', 'data', 'api', 'schemas', 'components', 'pages'],
  },
  { name: 'steps', pattern: 'src/steps/**', allow: ['fixtures', 'data'], forbiddenPackages: ['@playwright/test'] },
  { name: 'tests', pattern: 'tests/**', allow: ['config', 'data', 'api', 'schemas', 'fixtures'] },
];

/** Files allowed to read process.env when layers are on. */
const processEnvFiles = ['project.config.ts', 'playwright.config.ts', 'src/config/**'];

/**
 * @param {Layer[]} layers
 */
function layerConfigs(layers) {
  const layerFiles = layers.map((layer) => layer.pattern);

  return [
    {
      files: ['**/*.ts'],
      plugins: { boundaries },
      settings: {
        // Layers are classified by file (not by folder) so a layer can be a single file such as src/ui-profile.ts.
        'boundaries/files': layers.map((layer) => ({ category: layer.name, pattern: layer.pattern })),
        'import/resolver': { typescript: { alwaysTryTypes: true } },
      },
      rules: {
        'boundaries/dependencies': ['error', {
          default: 'disallow',
          policies: [
            // Packages are not layers: allow them all, forbiddenPackages below handles the exceptions.
            { allow: { to: { module: { origin: ['external', 'core'] } } } },
            ...layers.map((layer) => ({
              from: { file: { categories: layer.name } },
              allow: { to: { file: { categories: [layer.name, ...layer.allow] } } },
            })),
          ],
          message: '{{from.file.categories}} must not import {{to.file.categories}}: see the layer rules in CLAUDE.md.',
        }],
      },
    },
    ...layers
      .filter((layer) => layer.forbiddenPackages !== undefined)
      .map((layer) => ({
        files: [layer.pattern],
        rules: {
          'no-restricted-imports': ['error', {
            paths: (layer.forbiddenPackages ?? []).map((name) => ({
              name,
              message: `${layer.name} must not import ${name}: use the fixtures instead.`,
            })),
          }],
        },
      })),
    {
      files: layerFiles,
      ignores: processEnvFiles,
      rules: { 'no-restricted-syntax': ['error', ...playwrightRestrictions, processEnvRestriction] },
    },
  ];
}

/**
 * @param {{ ignores?: string[], layers?: Layer[] }} [options]
 */
export function breads(options = {}) {
  const extraIgnores = options.ignores ?? [];

  return defineConfig(
    { ignores: [...defaultIgnores, ...extraIgnores] },
    {
      files: ['**/*.ts'],
      extends: [tseslint.configs.strictTypeChecked],
      plugins: { '@eslint-community/eslint-comments': eslintComments },
      languageOptions: { parserOptions: { projectService: true } },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      rules: {
        'no-restricted-syntax': ['error', ...playwrightRestrictions],
        'no-empty-pattern': 'off', // fixtures that use no other fixture: ({}, use)
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-non-null-assertion': 'error',
        '@typescript-eslint/no-floating-promises': 'error',
        // Every eslint-disable says why: `// eslint-disable-next-line rule -- reason`.
        '@eslint-community/eslint-comments/require-description': ['error', { ignore: ['eslint-enable'] }],
        '@eslint-community/eslint-comments/no-unlimited-disable': 'error',
        '@eslint-community/eslint-comments/disable-enable-pair': 'error',
      },
    },
    ...(options.layers === undefined ? [] : layerConfigs(options.layers)),
  );
}

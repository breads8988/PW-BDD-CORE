// Negative tests for the shared rules: every file named "bad-*" in the fixture project
// must be flagged with exactly the rules listed here, and every other file must be clean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relative, join } from 'node:path';
import { ESLint } from 'eslint';

const fixtureDir = join(import.meta.dirname, 'fixture-project');

const expectedRulesByFile = {
  'src/steps/bad-imports-page.steps.ts': ['boundaries/dependencies'],
  'src/steps/bad-imports-playwright.steps.ts': ['no-restricted-imports'],
  'src/pages/bad-imports-api.page.ts': ['boundaries/dependencies'],
  'src/api/bad-imports-page.ts': ['boundaries/dependencies'],
  'src/api/bad-imports-data.ts': ['boundaries/dependencies'],
  'src/data/bad-imports-profile.ts': ['boundaries/dependencies'],
  'src/data/bad-imports-config.ts': ['boundaries/dependencies'],
  'src/data/bad-imports-api.ts': ['boundaries/dependencies'],
  'src/pages/bad-xpath-string.page.ts': ['no-restricted-syntax'],
  'src/pages/bad-xpath-template.page.ts': ['no-restricted-syntax'],
  'src/data/bad-reads-env.ts': ['no-restricted-syntax'],
  'src/data/bad-disable-without-reason.ts': ['@eslint-community/eslint-comments/require-description'],
};

// boundaries and the TypeScript resolver work from the current directory, as when a project runs `eslint .`.
process.chdir(fixtureDir);
const eslint = new ESLint({ cwd: fixtureDir });
const results = await eslint.lintFiles(['.']);
const rulesByFile = new Map(
  results.map((result) => [
    relative(fixtureDir, result.filePath),
    result.messages.map((message) => message.ruleId ?? `fatal: ${message.message}`).sort(),
  ]),
);

test('the fixture project has every expected bad file', () => {
  for (const fileName of Object.keys(expectedRulesByFile)) {
    assert.ok(rulesByFile.has(fileName), `${fileName} was not linted`);
  }
});

for (const [fileName, expectedRules] of Object.entries(expectedRulesByFile)) {
  test(`${fileName} is flagged by ${expectedRules.join(', ')}`, () => {
    assert.deepEqual(rulesByFile.get(fileName), [...expectedRules].sort());
  });
}

test('every other file is clean', () => {
  const flaggedGoodFiles = [...rulesByFile]
    .filter(([fileName, rules]) => !(fileName in expectedRulesByFile) && rules.length > 0)
    .map(([fileName, rules]) => `${fileName}: ${rules.join(', ')}`);

  assert.deepEqual(flaggedGoodFiles, []);
});

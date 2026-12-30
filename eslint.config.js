import { readdirSync } from 'node:fs';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Layers may only import from the ones below them: app > modules > entities > api > shared. */
const forbid = (files, layers, message) => ({
    files,
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: layers.flatMap(layer => [`@/${layer}`, `@/${layer}/*`]), message }] }] },
});
const modules = readdirSync('src/modules', { withFileTypes: true }).filter(item => item.isDirectory()).map(item => item.name);

export default tseslint.config(
    { ignores: ['dist', '.legacy', 'test-results', 'playwright-report', 'docs'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    { files: ['src/**'], ...reactHooks.configs.flat.recommended },
    { rules: { '@typescript-eslint/no-explicit-any': 'error' } },
    forbid(['src/shared/**'], ['api', 'entities', 'modules', 'app'], 'shared/ must not depend on other layers.'),
    forbid(['src/api/**'], ['entities', 'modules', 'app'], 'api/ may only use shared/.'),
    forbid(['src/entities/**'], ['modules', 'app'], 'entities/ may only use api/ and shared/.'),
    ...modules.map(name => forbid(
        [`src/modules/${name}/**`],
        ['app', ...modules.filter(other => other !== name).map(other => `modules/${other}`)],
        'Modules must not import each other or app/. Move shared code to entities/ or shared/.',
    )),
);

import { execFileSync } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('builds the published catalog from the same native examples as the static demos', async () => {
	const catalog = JSON.parse(await readFile('examples/catalog.json', 'utf8'));
	expect(catalog.examples.map(({ id }) => id)).toEqual([
		'basic-usage',
		'initial-columns',
		'french-labels',
		'column-events',
		'custom-palette',
		'class-only-import',
		'automatic-registration',
	]);
	for (const example of catalog.examples) {
		const page = ['class-only-import', 'automatic-registration'].includes(
			example.id,
		)
			? example.id === 'class-only-import'
				? 'esm'
				: 'unpkg'
			: 'index';
		const template = document.createElement('template');
		template.innerHTML = await readFile(`demo/${page}.html`, 'utf8');
		const live = template.content.querySelector(`#${example.id} .demo`);
		const authored = document.createElement('template');
		authored.innerHTML = example.html;
		expect(
			live
				.querySelector('table-modifiable')
				.outerHTML.replace(/\s+/g, ' '),
		).toBe(
			authored.content
				.querySelector('table-modifiable')
				.outerHTML.replace(/\s+/g, ' '),
		);
		expect(
			live.querySelector('table caption').textContent.trim(),
		).toBeTruthy();
		expect(
			template.content.querySelector(`#${example.id} pre code`)
				.textContent,
		).toContain(
			example.sources.find(({ language }) => language === 'html').code,
		);
		if (example.lang === 'fr') expect(live.getAttribute('lang')).toBe('fr');
	}
	const events = catalog.examples.find(({ id }) => id === 'column-events');
	expect(await readFile(join('demo', events.behaviorPath), 'utf8')).toBe(
		events.behavior,
	);
	execFileSync(process.execPath, ['scripts/build-examples.js', '--check']);
});

it('stages catalog dependencies without exposing authoring or development files', async () => {
	execFileSync(process.execPath, ['scripts/build-pages.js']);
	const events = JSON.parse(
		await readFile('examples/catalog.json', 'utf8'),
	).examples.find(({ id }) => id === 'column-events');
	expect(
		await readFile('_site/examples/column-events/behavior.js', 'utf8'),
	).toBe(events.behavior);
	expect(await readFile('_site/demo/index.html', 'utf8')).toContain(
		'id="microlighter-status"',
	);
	for (const file of [
		'package.json',
		'node_modules',
		'test',
		'examples/catalog.json',
		'examples/index.json',
		'examples/column-events/example.html',
	])
		await expect(access(`_site/${file}`)).rejects.toMatchObject({
			code: 'ENOENT',
		});
	const { files, exports: exportsMap } = JSON.parse(
		await readFile('package.json', 'utf8'),
	);
	expect(files).toContain('examples/catalog.json');
	expect(files).toContain('examples/column-events/behavior.js');
	expect(exportsMap['./examples/catalog.json']).toBe(
		'./examples/catalog.json',
	);
});

it('exposes the published event-log module through the package subpath', () => {
	expect(
		execFileSync(
			process.execPath,
			[
				'--input-type=module',
				'-e',
				"import { mount } from '@aarongustafson/table-modifiable/examples/column-events/behavior.js'; console.log(typeof mount);",
			],
			{ encoding: 'utf8' },
		).trim(),
	).toBe('function');
});

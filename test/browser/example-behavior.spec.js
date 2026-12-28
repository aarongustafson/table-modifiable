import { test, expect } from '@playwright/test';
import { serveDemo } from './demo-fixture.js';

test('catalog event log mounts within its root and cleanup prevents duplicate or stale records', async ({
	page,
}) => {
	await serveDemo(page);
	await page.goto('http://code-demo.test/demo/index.html');
	const result = await page.evaluate(async () => {
		const behaviorURL = new URL(
			'/examples/column-events/behavior.js',
			location.href,
		);
		const { mount } = await import(behaviorURL.href);
		const catalog = await fetch('/examples/catalog.json').then((response) =>
			response.json(),
		);
		const example = catalog.examples.find(
			({ id }) => id === 'column-events',
		);
		const roots = [
			document.createElement('div'),
			document.createElement('div'),
		];
		for (const root of roots) root.innerHTML = example.html;
		const cleanups = roots.map((root) => mount(root));
		const emit = (root, column) =>
			root.querySelector('table-modifiable').dispatchEvent(
				new CustomEvent('table-modifiable:change', {
					detail: { column, visible: false },
					bubbles: true,
				}),
			);
		emit(roots[0], '<img src=x onerror=alert(1)>');
		const isolated = roots[1].querySelectorAll('pre').length;
		const literal = roots[0].querySelector('pre').textContent;
		const images = roots[0].querySelectorAll('img').length;
		cleanups[0]();
		emit(roots[0], 'stale');
		const afterCleanup = roots[0].querySelectorAll('pre').length;
		const cleanup = mount(roots[0]);
		for (let i = 0; i < 7; i++) emit(roots[0], `Column ${i}`);
		const entries = [...roots[0].querySelectorAll('pre')].map(
			(pre) => JSON.parse(pre.textContent).column,
		);
		cleanup();
		cleanups[1]();
		return { isolated, literal, images, afterCleanup, entries };
	});
	expect(result.isolated).toBe(0);
	expect(result.literal).toContain('<img src=x onerror=alert(1)>');
	expect(result.images).toBe(0);
	expect(result.afterCleanup).toBe(1);
	expect(result.entries).toEqual([
		'Column 2',
		'Column 3',
		'Column 4',
		'Column 5',
		'Column 6',
	]);
});

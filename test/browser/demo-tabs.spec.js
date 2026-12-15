import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { serveDemo } from './demo-fixture.js';

const root = new URL('../../', import.meta.url);
const packageJSON = JSON.parse(
	await readFile(new URL('package.json', root), 'utf8'),
);
const source = await readFile(new URL('table-modifiable.js', root), 'utf8');
const definition = await readFile(new URL('define.js', root), 'utf8');

for (const name of ['index.html', 'esm.html', 'unpkg.html']) {
	test(`${name}: presentation changes preserve table controls, choices, visibility, and entered data`, async ({
		page,
	}) => {
		await serveDemo(page, {
			tabs: true,
			transformHtml: (html) =>
				html.replace(
					'<td>John Doe</td>',
					'<td>John Doe <input aria-label="Contact note" name="note" value="Original"></td>',
				),
		});
		await page.route(
			`https://esm.sh/@aarongustafson/table-modifiable@${packageJSON.version}/table-modifiable.js?bundle&target=es2022`,
			(route) =>
				route.fulfill({ contentType: 'text/javascript', body: source }),
		);
		await page.route(
			'https://unpkg.com/@aarongustafson/table-modifiable@latest/define.js?module',
			(route) =>
				route.fulfill({
					contentType: 'text/javascript',
					body: definition.replace(
						"'./table-modifiable.js'",
						"'http://code-demo.test/table-modifiable.js'",
					),
				}),
		);
		await page.goto(`http://code-demo.test/demo/${name}`);
		const tabs = page.locator('tabbed-interface[data-demo-tabs]').first();
		await expect(tabs).toHaveCount(1);
		await expect(tabs).toHaveAttribute('data-layout', 'tabs');
		await tabs
			.getByRole('tab', { name: 'Live example', exact: true })
			.click();
		const host = tabs.locator('table-modifiable');
		const field = host.getByRole('textbox', { name: 'Contact note' });
		await field.fill('Keep this note');
		await host.evaluate((host) => {
			window.tableChanges = [];
			host.addEventListener('table-modifiable:change', (event) => {
				window.tableChanges.push(event.detail);
			});
		});
		await host
			.getByRole('button', { name: 'Modify Table', exact: true })
			.click();
		const email = host.getByRole('checkbox', {
			name: 'Email',
			exact: true,
		});
		await email.uncheck();
		await email.focus();
		await host.evaluate((host) => {
			window.tableNodes = {
				host,
				table: host.querySelector('table'),
				button: host.querySelector('button'),
				popover: host.querySelector('[popover]'),
				checkboxes: [
					...host.querySelectorAll('input[type="checkbox"]'),
				],
				field: host.querySelector('input[name="note"]'),
			};
			window.tableMoves = 0;
			window.tableObserver = new MutationObserver((mutations) => {
				for (const mutation of mutations) {
					for (const node of [
						...mutation.addedNodes,
						...mutation.removedNodes,
					]) {
						if (node === host || node.contains(host))
							window.tableMoves++;
					}
				}
			});
			window.tableObserver.observe(document.body, {
				childList: true,
				subtree: true,
			});
		});
		for (const presentation of ['linear', 'tabs']) {
			await tabs.evaluate((tabs, value) => {
				tabs.presentation = value;
			}, presentation);
			await expect(tabs).toHaveAttribute('data-layout', presentation);
			await expect(email).toBeFocused();
			await expect(host.locator('[popover]')).toBeVisible();
			await expect(host.locator('th').nth(1)).toBeHidden();
			await expect(host.locator('td').nth(1)).toBeHidden();
			await expect(field).toHaveValue('Keep this note');
		}
		const toggle = page.getByRole('button', {
			name: 'Use tabs for examples',
			exact: true,
		});
		for (const pressed of ['false', 'true', 'false', 'true']) {
			await toggle.click();
			await expect(toggle).toHaveAttribute('aria-pressed', pressed);
			await expect(tabs).toHaveAttribute(
				'data-layout',
				pressed === 'true' ? 'tabs' : 'linear',
			);
			await expect(host.locator('[popover]')).toBeHidden();
			await expect(field).toHaveValue('Keep this note');
			await expect(host.locator('th').nth(1)).toBeHidden();
		}
		const result = await host.evaluate((host) => {
			window.tableObserver.disconnect();
			const before = window.tableNodes;
			return {
				sameNodes:
					before.host === host &&
					before.table === host.querySelector('table') &&
					before.button === host.querySelector('button') &&
					before.popover === host.querySelector('[popover]') &&
					before.field === host.querySelector('input[name="note"]') &&
					before.checkboxes.every(
						(checkbox, index) =>
							checkbox ===
							host.querySelectorAll('input[type="checkbox"]')[
								index
							],
					),
				moves: window.tableMoves,
				buttons: host.querySelectorAll('.modification-tools-toggle')
					.length,
				popovers: host.querySelectorAll('[popover]').length,
				choices: [
					...host.querySelectorAll('input[type="checkbox"]'),
				].map((checkbox) => checkbox.checked),
				changes: window.tableChanges,
			};
		});
		expect(result).toEqual({
			sameNodes: true,
			moves: 0,
			buttons: 1,
			popovers: 1,
			choices: [true, false, true],
			changes: [{ column: 'Email', visible: false }],
		});
	});
}

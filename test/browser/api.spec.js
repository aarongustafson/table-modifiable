import { test, expect } from '@playwright/test';

test('pre-definition properties replay during a detached upgrade without rendering or events', async ({
	page,
}) => {
	await page.goto('/demo/index.html');
	const result = await page.evaluate(async () => {
		const { TableModifiableElement } = await import(
			new URL('/table-modifiable.js', window.location.href).href
		);
		const host = document.createElement('detached-modifiable');
		host.innerHTML =
			'<table><thead><tr><th>Nom</th><th>Courriel</th></tr></thead><tbody><tr><td>Ada</td><td>ada@example.com</td></tr></tbody></table>';
		const properties = {
			removable: ['removable', 'Nom,Courriel'],
			startWith: ['start-with', 'Nom'],
			buttonLabel: ['button-label', 'Modifier'],
			buttonAriaLabel: ['button-aria-label', 'Modifier les colonnes'],
			toolsLabel: ['tools-label', 'Afficher les colonnes'],
		};
		let changes = 0;
		host.addEventListener('table-modifiable:change', () => changes++);
		for (const [property, [attribute, value]] of Object.entries(
			properties,
		)) {
			host.setAttribute(attribute, 'older markup');
			host[property] = value;
		}
		class DetachedModifiable extends TableModifiableElement {}
		customElements.define('detached-modifiable', DetachedModifiable);
		customElements.upgrade(host);
		await new Promise(requestAnimationFrame);
		const upgraded = Object.fromEntries(
			Object.entries(properties).map(([property, [attribute]]) => [
				property,
				[
					host[property],
					host.getAttribute(attribute),
					Object.hasOwn(host, property),
				],
			]),
		);
		const beforeConnection = {
			upgraded,
			controls: host.querySelectorAll('button, [popover]').length,
			display: host.querySelectorAll('th')[1].style.display,
			changes,
		};
		for (const [property, [attribute, value]] of Object.entries(
			properties,
		)) {
			host[property] = null;
			if (host.hasAttribute(attribute))
				throw new Error(`${property} did not remove its attribute`);
			host[property] = value;
		}
		document.body.append(host);
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
		const connected = {
			label: host.querySelector('button').textContent,
			checkboxes: [...host.querySelectorAll('input')].map(
				(input) => input.checked,
			),
			display: host.querySelectorAll('th')[1].style.display,
			changes,
		};
		host.remove();
		host.toolsLabel = 'Detached again';
		return {
			beforeConnection,
			connected,
			detachedAgain: host.getAttribute('tools-label'),
		};
	});
	expect(result.beforeConnection).toEqual({
		upgraded: {
			removable: ['Nom,Courriel', 'Nom,Courriel', false],
			startWith: ['Nom', 'Nom', false],
			buttonLabel: ['Modifier', 'Modifier', false],
			buttonAriaLabel: [
				'Modifier les colonnes',
				'Modifier les colonnes',
				false,
			],
			toolsLabel: [
				'Afficher les colonnes',
				'Afficher les colonnes',
				false,
			],
		},
		controls: 0,
		display: '',
		changes: 0,
	});
	expect(result.connected).toEqual({
		label: 'Modifier',
		checkboxes: [true, false],
		display: 'none',
		changes: 0,
	});
	expect(result.detachedAgain).toBe('Detached again');
});

test('live labels preserve native popover, keyboard focus, form data, and event contract', async ({
	page,
}) => {
	await page.goto('/demo/index.html');
	await page.evaluate(() => {
		document.body.innerHTML = `
			<form id="contacts">
				<table-modifiable removable="Name,Email">
					<table>
						<thead><tr><th>Name</th><th>Email</th></tr></thead>
						<tbody><tr><td><input name="name" value="Ada"></td><td><input name="email" value="ada@example.com"></td></tr></tbody>
					</table>
				</table-modifiable>
			</form>`;
		window.modifiableChanges = [];
		document
			.querySelector('table-modifiable')
			.addEventListener('table-modifiable:change', (event) => {
				window.modifiableChanges.push({
					detail: event.detail,
					bubbles: event.bubbles,
					composed: event.composed,
					cancelable: event.cancelable,
				});
			});
	});
	const host = page.locator('table-modifiable');
	const toggle = host.getByRole('button', {
		name: 'Modify Table',
		exact: true,
	});
	await toggle.focus();
	await page.keyboard.press('Enter');
	const email = host.getByRole('checkbox', { name: 'Email' });
	await email.focus();
	await page.keyboard.press('Space');
	await expect(email).not.toBeChecked();
	await page.evaluate(() => {
		const host = document.querySelector('table-modifiable');
		host.buttonLabel = 'Modifier le tableau';
		host.toolsLabel = 'Afficher les colonnes';
		host.lang = 'fr';
	});
	await expect(email).toBeFocused();
	await expect(host.locator('[popover]')).toBeVisible();
	await expect(
		host.getByRole('button', { name: 'Modifier le tableau', exact: true }),
	).toBeVisible();
	await expect(host.locator('th').nth(1)).toBeHidden();
	await expect(host.locator('td').nth(1)).toBeHidden();
	await page.keyboard.press('Space');
	await expect(email).toBeChecked();
	await page.keyboard.press('Escape');
	await expect(host.locator('[popover]')).toBeHidden();
	const result = await page.evaluate(() => ({
		changes: window.modifiableChanges,
		data: [...new FormData(document.querySelector('form'))],
	}));
	expect(result.changes).toEqual([
		{
			detail: { column: 'Email', visible: false },
			bubbles: true,
			composed: false,
			cancelable: false,
		},
		{
			detail: { column: 'Email', visible: true },
			bubbles: true,
			composed: false,
			cancelable: false,
		},
	]);
	expect(result.data).toEqual([
		['name', 'Ada'],
		['email', 'ada@example.com'],
	]);
});

test('disconnect restores authored cell display and priority but preserves later author edits', async ({
	page,
}) => {
	await page.goto('/demo/index.html');
	const result = await page.evaluate(async () => {
		const host = document.createElement('table-modifiable');
		host.removable = 'Name,Email';
		host.innerHTML =
			'<table><thead><tr><th>Name</th><th style="display: table-cell !important">Email</th></tr></thead><tbody><tr><td>Ada</td><td>ada@example.com</td></tr></tbody></table>';
		document.body.append(host);
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
		const header = host.querySelectorAll('th')[1];
		const cell = host.querySelectorAll('td')[1];
		host.querySelectorAll('.modification-tools input')[1].click();
		cell.style.display = 'block';
		host.remove();
		const restored = {
			header: header.style.display,
			priority: header.style.getPropertyPriority('display'),
			cell: cell.style.display,
			controls: host.querySelectorAll('button, [popover]').length,
		};
		host.startWith = 'Name';
		document.body.append(host);
		host.remove();
		await new Promise(requestAnimationFrame);
		return {
			restored,
			afterCanceledReconnect:
				host.querySelectorAll('button, [popover]').length,
		};
	});
	expect(result).toEqual({
		restored: {
			header: 'table-cell',
			priority: 'important',
			cell: 'block',
			controls: 0,
		},
		afterCanceledReconnect: 0,
	});
});

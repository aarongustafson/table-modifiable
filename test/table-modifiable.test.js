import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TableModifiableElement } from '../table-modifiable.js';

const waitForInitialization = async () => {
	await new Promise((resolve) => setTimeout(resolve, 0));
	await new Promise((resolve) => {
		if (typeof globalThis.requestAnimationFrame === 'function') {
			globalThis.requestAnimationFrame(resolve);
			return;
		}
		setTimeout(resolve, 0);
	});
	await new Promise((resolve) => setTimeout(resolve, 0));
};

describe('TableModifiableElement', () => {
	let element;

	beforeEach(() => {
		// Define the custom element if not already defined
		if (!customElements.get('table-modifiable')) {
			customElements.define('table-modifiable', TableModifiableElement);
		}

		element = document.createElement('table-modifiable');
		document.body.appendChild(element);
	});

	afterEach(() => {
		if (element && element.parentNode) {
			element.remove();
		}
	});

	it('should be defined', () => {
		expect(customElements.get('table-modifiable')).toBe(
			TableModifiableElement,
		);
	});

	it('should create an instance', () => {
		expect(element).toBeInstanceOf(TableModifiableElement);
		expect(element).toBeInstanceOf(HTMLElement);
	});

	it('should not have a shadow root (Light DOM)', () => {
		expect(element.shadowRoot).toBeFalsy();
	});

	describe('properties', () => {
		it('reflects detached configuration without creating controls or events', async () => {
			const detached = document.createElement('table-modifiable');
			const change = vi.fn();
			detached.addEventListener('table-modifiable:change', change);
			for (const [property, attribute] of [
				['removable', 'removable'],
				['startWith', 'start-with'],
				['buttonLabel', 'button-label'],
				['buttonAriaLabel', 'button-aria-label'],
				['toolsLabel', 'tools-label'],
			]) {
				detached[property] = 'Nom';
				expect(detached.getAttribute(attribute)).toBe('Nom');
				detached.setAttribute(attribute, '');
				expect(detached[property]).toBe('');
				detached[property] = '';
				expect(detached[property]).toBeNull();
				detached[property] = undefined;
				expect(detached.hasAttribute(attribute)).toBe(false);
			}
			await waitForInitialization();
			expect(detached.children).toHaveLength(0);
			expect(change).not.toHaveBeenCalled();
		});

		it('should reflect removable attribute via property', () => {
			element.removable = 'Name,Email';
			expect(element.getAttribute('removable')).toBe('Name,Email');
			element.removable = null;
			expect(element.hasAttribute('removable')).toBe(false);
		});

		describe('live configuration and cleanup', () => {
			beforeEach(async () => {
				element.removable = 'Name,Email';
				element.innerHTML = `
					<table>
						<thead><tr><th>Name</th><th>Email</th></tr></thead>
						<tbody><tr><td><input name="name" value="Ada"></td><td>ada@example.com</td></tr></tbody>
					</table>
				`;
				await waitForInitialization();
			});

			it('relabels existing controls without resetting visibility, focus, values, or events', async () => {
				const button = element.querySelector(
					'.modification-tools-toggle',
				);
				const tools = element.querySelector('.modification-tools');
				const checkbox = tools.querySelectorAll('input')[1];
				const field = element.querySelector('td input');
				field.value = 'Grace';
				checkbox.click();
				checkbox.focus();
				const change = vi.fn();
				element.addEventListener('table-modifiable:change', change);

				element.buttonLabel = 'Modifier <b>le tableau</b>';
				element.setAttribute('tools-label', 'Afficher les colonnes');
				await waitForInitialization();

				expect(
					element.querySelector('.modification-tools-toggle'),
				).toBe(button);
				expect(element.querySelector('.modification-tools')).toBe(
					tools,
				);
				expect(button.textContent).toBe('Modifier <b>le tableau</b>');
				expect(button.querySelector('b')).toBeNull();
				expect(button.getAttribute('aria-label')).toBe(
					button.textContent,
				);
				expect(
					tools.querySelector('.modification-tools-heading')
						.textContent,
				).toBe('Afficher les colonnes');
				expect(checkbox.checked).toBe(false);
				expect(element.querySelectorAll('th')[1].style.display).toBe(
					'none',
				);
				expect(document.activeElement).toBe(checkbox);
				expect(field.value).toBe('Grace');
				expect(change).not.toHaveBeenCalled();

				element.buttonAriaLabel = 'Modifier les colonnes du tableau';
				element.buttonLabel = 'Colonnes';
				expect(button.getAttribute('aria-label')).toBe(
					'Modifier les colonnes du tableau',
				);
				element.buttonAriaLabel = null;
				expect(button.getAttribute('aria-label')).toBe('Colonnes');
				element.buttonLabel = '';
				element.setAttribute('tools-label', '');
				expect(button.textContent).toBe('Modify Table');
				expect(button.getAttribute('aria-label')).toBe('Modify Table');
				expect(
					tools.querySelector('.modification-tools-heading')
						.textContent,
				).toBe('Show/Hide Columns');
			});

			it('restores previous visibility before rebuilding controls and removes stale listeners', async () => {
				const oldCheckbox = element.querySelectorAll(
					'.modification-tools input',
				)[1];
				oldCheckbox.click();
				const change = vi.fn();
				element.addEventListener('table-modifiable:change', change);

				element.startWith = 'Name,Email';
				await waitForInitialization();

				expect(
					element.querySelectorAll('.modification-tools input')[1]
						.checked,
				).toBe(true);
				expect(element.querySelectorAll('th')[1].style.display).toBe(
					'',
				);
				expect(element.querySelectorAll('td')[1].style.display).toBe(
					'',
				);
				oldCheckbox.click();
				expect(change).not.toHaveBeenCalled();
			});

			it('restores authored display values and priorities on disconnect without overwriting later author changes', async () => {
				const header = element.querySelectorAll('th')[1];
				const cell = element.querySelectorAll('td')[1];
				header.style.setProperty('display', 'block', 'important');
				cell.style.display = 'inline';
				element
					.querySelectorAll('.modification-tools input')[1]
					.click();
				cell.style.display = 'block';

				element.remove();

				expect(header.style.display).toBe('block');
				expect(header.style.getPropertyPriority('display')).toBe(
					'important',
				);
				expect(cell.style.display).toBe('block');
				expect(element.querySelector('.modification-tools')).toBeNull();
			});

			it('restores hidden cells when configuration becomes unusable', async () => {
				element
					.querySelectorAll('.modification-tools input')[1]
					.click();
				element.removable = null;
				await waitForInitialization();
				expect(element.querySelector('.modification-tools')).toBeNull();
				expect(element.querySelectorAll('th')[1].style.display).toBe(
					'',
				);
				expect(element.querySelectorAll('td')[1].style.display).toBe(
					'',
				);
			});
		});

		it('should reflect start-with attribute via property', () => {
			element.startWith = 'Name';
			expect(element.getAttribute('start-with')).toBe('Name');
			element.startWith = '';
			expect(element.hasAttribute('start-with')).toBe(false);
		});

		it('should reflect label attributes via properties', () => {
			element.buttonLabel = 'Customize';
			element.buttonAriaLabel = 'Customize columns';
			element.toolsLabel = 'Pick Columns';
			expect(element.getAttribute('button-label')).toBe('Customize');
			expect(element.getAttribute('button-aria-label')).toBe(
				'Customize columns',
			);
			expect(element.getAttribute('tools-label')).toBe('Pick Columns');
		});

		it('should upgrade properties set before connecting', async () => {
			const preConnected = document.createElement('table-modifiable');
			preConnected.removable = 'Name';
			preConnected.startWith = 'Name';
			preConnected.innerHTML = `
				<table>
					<thead>
						<tr>
							<th>Name</th>
						</tr>
					</thead>
				</table>
			`;
			document.body.appendChild(preConnected);
			await waitForInitialization();
			const checkboxes = preConnected.querySelectorAll(
				'.modification-tools input[type="checkbox"]',
			);
			expect(checkboxes.length).toBe(1);
			preConnected.remove();
		});
	});

	it('should render modification tools when table and removable attribute are present', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>John</td>
						<td>john@example.com</td>
					</tr>
				</tbody>
			</table>
		`;

		// Wait for initialization
		await waitForInitialization();

		const button = element.querySelector('.modification-tools-toggle');
		const popover = element.querySelector('.modification-tools');
		expect(button).toBeTruthy();
		expect(popover).toBeTruthy();
		expect(popover.getAttribute('popover')).toBe('auto');
	});

	it('should initialize when table is added after connection', async () => {
		element.setAttribute('removable', 'Name');
		await waitForInitialization();
		expect(element.querySelector('.modification-tools')).toBeFalsy();

		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();
		expect(element.querySelector('.modification-tools')).toBeTruthy();
	});

	it('should cleanup tools when table is removed but component stays connected', async () => {
		element.setAttribute('removable', 'Name');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
					</tr>
				</thead>
			</table>
		`;
		await waitForInitialization();
		expect(element.querySelector('.modification-tools')).toBeTruthy();

		element.innerHTML = '';
		await waitForInitialization();
		expect(element.querySelector('.modification-tools')).toBeFalsy();
	});

	it('should rebuild controls when removable attribute changes', async () => {
		element.setAttribute('removable', 'Name');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;
		await waitForInitialization();
		let checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		expect(checkboxes.length).toBe(1);

		element.setAttribute('removable', 'Name,Email');
		await waitForInitialization();
		checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		expect(checkboxes.length).toBe(2);
	});

	it('should create checkboxes for each removable column', async () => {
		element.setAttribute('removable', 'Name,Email,Phone');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
						<th>Phone</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		expect(checkboxes.length).toBe(3);
		expect(checkboxes[0].value).toBe('Name');
		expect(checkboxes[1].value).toBe('Email');
		expect(checkboxes[2].value).toBe('Phone');
	});

	it('should check all boxes by default when start-with is not specified', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		checkboxes.forEach((checkbox) => {
			expect(checkbox.checked).toBe(true);
		});
	});

	it('should only check specified columns when start-with is provided', async () => {
		element.setAttribute('removable', 'Name,Email,Phone');
		element.setAttribute('start-with', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
						<th>Phone</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		expect(checkboxes[0].checked).toBe(true); // Name
		expect(checkboxes[1].checked).toBe(true); // Email
		expect(checkboxes[2].checked).toBe(false); // Phone
	});

	it('should hide columns that are not in start-with', async () => {
		element.setAttribute('removable', 'Name,Email,Phone');
		element.setAttribute('start-with', 'Name');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
						<th>Phone</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>John</td>
						<td>john@example.com</td>
						<td>555-1234</td>
					</tr>
				</tbody>
			</table>
		`;

		await waitForInitialization();

		const table = element.querySelector('table');
		const emailHeader = table.querySelectorAll('th')[1];
		const phoneHeader = table.querySelectorAll('th')[2];
		const emailCell = table.querySelectorAll('td')[1];
		const phoneCell = table.querySelectorAll('td')[2];

		expect(emailHeader.style.display).toBe('none');
		expect(phoneHeader.style.display).toBe('none');
		expect(emailCell.style.display).toBe('none');
		expect(phoneCell.style.display).toBe('none');
	});

	it('should toggle column visibility when checkbox is clicked', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>John</td>
						<td>john@example.com</td>
					</tr>
				</tbody>
			</table>
		`;

		await waitForInitialization();

		const table = element.querySelector('table');
		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		const emailCheckbox = checkboxes[1]; // Email checkbox
		const emailHeader = table.querySelectorAll('th')[1];
		const emailCell = table.querySelectorAll('td')[1];

		// Initially visible
		expect(emailHeader.style.display).not.toBe('none');
		expect(emailCell.style.display).not.toBe('none');

		// Uncheck to hide
		emailCheckbox.checked = false;
		emailCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		expect(emailHeader.style.display).toBe('none');
		expect(emailCell.style.display).toBe('none');

		// Check to show
		emailCheckbox.checked = true;
		emailCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		expect(emailHeader.style.display).toBe('');
		expect(emailCell.style.display).toBe('');
	});

	it('should dispatch custom event when column visibility changes', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const eventHandler = vi.fn();
		element.addEventListener('table-modifiable:change', eventHandler);

		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		const emailCheckbox = checkboxes[1];

		emailCheckbox.checked = false;
		emailCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		expect(eventHandler).toHaveBeenCalledOnce();
		expect(eventHandler.mock.calls[0][0].detail).toEqual({
			column: 'Email',
			visible: false,
		});
	});

	it('should handle simple multi-column tables', async () => {
		element.setAttribute('removable', 'Product,Price,Stock,Category');
		element.setAttribute('start-with', 'Product,Price');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Product</th>
						<th>Price</th>
						<th>Stock</th>
						<th>Category</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>Widget</td>
						<td>$9.99</td>
						<td>42</td>
						<td>Tools</td>
					</tr>
					<tr>
						<td>Gadget</td>
						<td>$19.99</td>
						<td>15</td>
						<td>Electronics</td>
					</tr>
				</tbody>
			</table>
		`;

		await waitForInitialization();

		const table = element.querySelector('table');
		const headerRow = table.querySelector('thead tr');
		const bodyRows = table.querySelectorAll('tbody tr');

		// Stock and Category should be hidden initially
		const stockHeader = headerRow.querySelectorAll('th')[2];
		const categoryHeader = headerRow.querySelectorAll('th')[3];
		const stockCell1 = bodyRows[0].querySelectorAll('td')[2];
		const categoryCell1 = bodyRows[0].querySelectorAll('td')[3];
		const stockCell2 = bodyRows[1].querySelectorAll('td')[2];
		const categoryCell2 = bodyRows[1].querySelectorAll('td')[3];

		expect(stockHeader.style.display).toBe('none');
		expect(categoryHeader.style.display).toBe('none');
		expect(stockCell1.style.display).toBe('none');
		expect(categoryCell1.style.display).toBe('none');
		expect(stockCell2.style.display).toBe('none');
		expect(categoryCell2.style.display).toBe('none');

		// Now show Stock column
		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		const stockCheckbox = checkboxes[2]; // Stock checkbox
		stockCheckbox.checked = true;
		stockCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		expect(stockHeader.style.display).toBe('');
		expect(stockCell1.style.display).toBe('');
		expect(stockCell2.style.display).toBe('');
	});

	it('should warn if no table is found', async () => {
		const consoleWarnSpy = vi
			.spyOn(console, 'warn')
			.mockImplementation(() => {});

		element.setAttribute('removable', 'Name,Email');
		// No table in element

		await waitForInitialization();

		expect(consoleWarnSpy).toHaveBeenCalledWith(
			'table-modifiable: No table element found',
		);

		consoleWarnSpy.mockRestore();
	});

	it('should warn if removable attribute is missing', async () => {
		const consoleWarnSpy = vi
			.spyOn(console, 'warn')
			.mockImplementation(() => {});

		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		expect(consoleWarnSpy).toHaveBeenCalledWith(
			'table-modifiable: No removable attribute specified',
		);

		consoleWarnSpy.mockRestore();
	});

	it('should cleanup when removed from DOM', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		expect(element.querySelector('.modification-tools')).toBeTruthy();

		element.remove();

		// Tools should be removed
		expect(document.querySelector('.modification-tools')).toBeFalsy();
	});

	it('should use default button label when not specified', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const button = element.querySelector('.modification-tools-toggle');
		expect(button.textContent).toBe('Modify Table');
		expect(button.getAttribute('aria-label')).toBe('Modify Table');
	});

	it('should use custom button labels when specified', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.setAttribute('button-label', 'Customize');
		element.setAttribute('button-aria-label', 'Customize table columns');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const button = element.querySelector('.modification-tools-toggle');
		expect(button.textContent).toBe('Customize');
		expect(button.getAttribute('aria-label')).toBe(
			'Customize table columns',
		);
	});

	it('should use property-set labels when provided', async () => {
		element.buttonLabel = 'Property Customize';
		element.buttonAriaLabel = 'Property customize aria';
		element.toolsLabel = 'Property Tools';
		element.setAttribute('removable', 'Name');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
					</tr>
				</thead>
			</table>
		`;
		await waitForInitialization();
		const button = element.querySelector('.modification-tools-toggle');
		const heading = element.querySelector('.modification-tools-heading');
		expect(button.textContent).toBe('Property Customize');
		expect(button.getAttribute('aria-label')).toBe(
			'Property customize aria',
		);
		expect(heading.textContent).toBe('Property Tools');
	});

	it('should use custom tools label when specified', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.setAttribute('tools-label', 'Select Columns');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const heading = element.querySelector('.modification-tools-heading');
		expect(heading.textContent).toBe('Select Columns');
	});

	it('should use default tools label when not specified', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
			</table>
		`;

		await waitForInitialization();

		const heading = element.querySelector('.modification-tools-heading');
		expect(heading.textContent).toBe('Show/Hide Columns');
	});

	it('should prevent unchecking the last visible column', async () => {
		element.setAttribute('removable', 'Name,Email,Phone');
		element.setAttribute('start-with', 'Name');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
						<th>Phone</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>John</td>
						<td>john@example.com</td>
						<td>555-1234</td>
					</tr>
				</tbody>
			</table>
		`;

		await waitForInitialization();

		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		const nameCheckbox = checkboxes[0]; // Only checked column

		// Try to uncheck the last visible column
		nameCheckbox.checked = false;
		nameCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		// Should remain checked
		expect(nameCheckbox.checked).toBe(true);

		// Column should still be visible
		const table = element.querySelector('table');
		const nameHeader = table.querySelector('thead th');
		expect(nameHeader.style.display).not.toBe('none');
	});

	it('should allow unchecking when multiple columns are visible', async () => {
		element.setAttribute('removable', 'Name,Email');
		element.innerHTML = `
			<table>
				<thead>
					<tr>
						<th>Name</th>
						<th>Email</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>John</td>
						<td>john@example.com</td>
					</tr>
				</tbody>
			</table>
		`;

		await waitForInitialization();

		const checkboxes = element.querySelectorAll(
			'.modification-tools input[type="checkbox"]',
		);
		const nameCheckbox = checkboxes[0];
		const emailCheckbox = checkboxes[1];

		// Both should be checked initially
		expect(nameCheckbox.checked).toBe(true);
		expect(emailCheckbox.checked).toBe(true);

		// Uncheck one (should work since there's another visible)
		nameCheckbox.checked = false;
		nameCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		expect(nameCheckbox.checked).toBe(false);

		// Now try to uncheck the last one (should be prevented)
		emailCheckbox.checked = false;
		emailCheckbox.dispatchEvent(new Event('change', { bubbles: true }));

		expect(emailCheckbox.checked).toBe(true);
	});
});

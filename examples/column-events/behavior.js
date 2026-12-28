export function mount(root) {
	const table = root.querySelector('#event-demo');
	const log = root.querySelector('#event-log');
	const record = (event) => {
		const pre = document.createElement('pre');
		pre.textContent = JSON.stringify(
			{
				column: event.detail.column,
				visible: event.detail.visible,
				timestamp: new Date().toLocaleTimeString(),
			},
			null,
			2,
		);
		log.appendChild(pre);
		const entries = log.querySelectorAll('pre');
		if (entries.length > 5) entries[0].remove();
	};
	table.addEventListener('table-modifiable:change', record);
	return () => table.removeEventListener('table-modifiable:change', record);
}

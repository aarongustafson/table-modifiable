const mounts = [];
const root0 = document
	.getElementById('column-events')
	?.querySelector(
		':scope > .code-demo-pair > .demo, :scope > .code-demo-pair > tabbed-interface[data-demo-tabs] > .demo',
	);
if (root0) {
	mounts.push(
		import('../examples/column-events/behavior.js')
			.then(({ mount: mount0 }) => {
				if (root0.isConnected) mount0(root0);
			})
			.catch((error) =>
				console.error(
					'Example behavior could not load:',
					'column-events',
					error,
				),
			),
	);
}
await Promise.all(mounts);

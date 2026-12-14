export interface TableModifiableChangeDetail {
	column: string;
	visible: boolean;
}

export type TableModifiableChangeEvent =
	CustomEvent<TableModifiableChangeDetail>;

export declare class TableModifiableElement extends HTMLElement {
	/** Authored exact column names; changing this list rebuilds controls. */
	get removable(): string | null;
	set removable(value: string | null | undefined);
	/** Authored initial visible names; changing this list rebuilds controls. */
	get startWith(): string | null;
	set startWith(value: string | null | undefined);
	/** Authored visible toggle label; null uses the default. Updates in place. */
	get buttonLabel(): string | null;
	set buttonLabel(value: string | null | undefined);
	/** Authored accessible name; null uses the visible toggle label. Updates in place. */
	get buttonAriaLabel(): string | null;
	set buttonAriaLabel(value: string | null | undefined);
	/** Authored panel label; null uses the default. Updates in place. */
	get toolsLabel(): string | null;
	set toolsLabel(value: string | null | undefined);
}

declare global {
	interface HTMLElementTagNameMap {
		'table-modifiable': TableModifiableElement;
	}

	interface GlobalEventHandlersEventMap {
		'table-modifiable:change': TableModifiableChangeEvent;
	}
}

import type { InteractionMode } from "@/shared/model/interaction-mode";

export interface TemplatePreviewInteractions {
	mode?: InteractionMode;
	onDatabaseValueChange?: (
		databaseId: string,
		rowId: string,
		propertyId: string,
		value: unknown,
	) => void;
	onDatabaseViewChange?: (blockId: string, viewId: string) => void;
	onTodoCheckedChange?: (blockId: string, checked: boolean) => void;
	onBlockTextChange?: (blockId: string, text: string) => void;
	onInsertTextBlockAfter?: (blockId: string) => string | null;
	onDeleteBlock?: (blockId: string) => string | null;
	onAddRow?: (databaseId: string) => string | null;
	onDeleteRow?: (databaseId: string, rowId: string) => void;
}

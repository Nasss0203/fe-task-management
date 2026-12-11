import type { AiModificationOperation } from "@/entities/ai-assistant/model/ai-assistant.types";
import type { AiChatTranslator } from "./types";

/** "1 operation · 1 edit": the operation count, then only the non-zero parts. */
export function formatPlanCounts(t: AiChatTranslator, operations: readonly AiModificationOperation[]): string {
	const sum = (count: (operation: AiModificationOperation) => number) =>
		operations.reduce((total, operation) => total + count(operation), 0);
	const blocks = sum((operation) => (operation.type === "INSERT_BLOCKS" ? operation.blocks.length : 0));
	const rows = sum((operation) => (operation.type === "CREATE_DATABASE_ROWS" ? operation.rows.length : 0));
	const todos = sum((operation) => (operation.type === "SET_TODO_CHECKED" ? 1 : 0));
	const edits = sum((operation) => (operation.type === "SET_BLOCK_TEXT" ? 1 : 0));
	const deletions = sum((operation) => (operation.type === "DELETE_BLOCK" ? 1 : 0));
	const databases = sum((operation) => (operation.type === "CREATE_DATABASE" ? 1 : 0));
	return [
		t("counts.operations", { count: operations.length }),
		blocks > 0 && t("counts.blocks", { count: blocks }),
		databases > 0 && t("counts.databases", { count: databases }),
		rows > 0 && t("counts.rows", { count: rows }),
		todos > 0 && t("counts.todos", { count: todos }),
		edits > 0 && t("counts.edits", { count: edits }),
		deletions > 0 && t("counts.deletions", { count: deletions }),
	]
		.filter(Boolean)
		.join(" · ");
}

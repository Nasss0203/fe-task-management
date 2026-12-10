export const MAX_PAGE_REPLY_LENGTH = 120;

export const PAGE_QUESTION_REASONS = ["MISSING_CURRENT_PAGE", "UNRESOLVED_PAGE"];

const QUOTED = /"[^"]*"|“[^”]*”|'[^']*'|‘[^’]*’/gu;
const COMMAND_WORD = /(?:^|\s)(?:them|tao|xoa|sua|doi|tich|bo|viet|chen|ghi|add|create|delete|remove|edit|update|write|insert|check|uncheck)(?=\s|$)/u;

export function isPageNameReply(text: string): boolean {
	const reply = text.trim();
	if (!reply || reply.length > MAX_PAGE_REPLY_LENGTH) return false;
	const folded = reply.replace(QUOTED, " ").normalize("NFD").replace(/\p{M}/gu, "")
		.replace(/[đĐ]/gu, "d").toLowerCase();
	return !COMMAND_WORD.test(folded);
}

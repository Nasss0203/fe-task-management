import type { PageTemplate, TemplateListingDto } from "@/entities/template";

export type ListingState = "NOT_LISTED" | "DRAFT" | "UNPUBLISHED" | "LIVE";

export const LISTING_STATE_DOT: Record<ListingState, string> = {
	NOT_LISTED: "bg-muted-foreground/50",
	DRAFT: "bg-amber-500",
	UNPUBLISHED: "bg-muted-foreground",
	LIVE: "bg-emerald-500",
};

export function getListingState(
	template: Pick<PageTemplate, "visibility" | "status">,
	listing?: TemplateListingDto | null,
): ListingState {
	if (!listing) return "NOT_LISTED";
	// Public visibility is required for the listing to be reachable.
	if (
		listing.status === "PUBLISHED" &&
		template.visibility === "PUBLIC" &&
		template.status !== "ARCHIVED"
	) {
		return "LIVE";
	}
	return listing.published_version_id ? "UNPUBLISHED" : "DRAFT";
}

"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { useTogglePageFavorite } from "@/entities/page/model/page.mutations";
import { usePageFavorites } from "@/entities/page/model/page.queries";
import type { Page } from "@/entities/page/model/page.types";

import { Button } from "@/shared/ui/button";

interface FavoritePageButtonProps {
	page: Page;
}

export function FavoritePageButton({ page }: FavoritePageButtonProps) {
	const t = useTranslations("pageActions");
	const { data: favorites = [] } = usePageFavorites(page.workspace_id);
	const toggleFavorite = useTogglePageFavorite();

	const isFavorite = favorites.some((favorite) => favorite.id === page.id);

	return (
		<Button
			variant='ghost'
			size='icon'
			className='h-7 w-7'
			aria-label={isFavorite ? t("removeFromFavorites") : t("addToFavorites")}
			aria-pressed={isFavorite}
			disabled={toggleFavorite.isPending}
			onClick={() =>
				toggleFavorite.mutate(
					{ page, isFavorite },
					{
						onError: () => {
							toast.error(t("favoriteFailed"));
						},
					},
				)
			}
		>
			<Star
				className={isFavorite ? "fill-yellow-400 text-yellow-400" : ""}
			/>
		</Button>
	);
}

"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { Button } from "@/shared/ui/button";

export function LoadMoreRows({ onLoadMore }: { onLoadMore: () => void }) {
	const t = useTranslations("common");
	const sentinelRef = useRef<HTMLDivElement>(null);
	const canObserve = typeof IntersectionObserver !== "undefined";

	useEffect(() => {
		const sentinel = sentinelRef.current;
		if (!canObserve || !sentinel) return;

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
			},
			{ rootMargin: "200px" },
		);
		observer.observe(sentinel);

		return () => observer.disconnect();
	}, [canObserve, onLoadMore]);

	return (
		<div
			ref={sentinelRef}
			data-testid='load-more-rows'
			className='flex justify-center py-2'
		>
			{!canObserve && (
				<Button
					variant='ghost'
					size='sm'
					className='px-2.5 text-[12.5px] font-normal text-muted-foreground'
					onClick={onLoadMore}
				>
					{t("loadMore")}
				</Button>
			)}
		</div>
	);
}

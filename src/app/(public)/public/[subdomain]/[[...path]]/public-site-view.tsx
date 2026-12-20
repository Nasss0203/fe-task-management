"use client";

import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";

import { usePublicPage } from "@/entities/public-site/model/public-site.queries";
import { usePublicPageRealtime } from "@/entities/public-site/model/public-site.realtime";
import { Button } from "@/shared/ui/button";
import {
	PublicPage,
	PublicPageSkeleton,
} from "@/widgets/public-page/ui/PublicPage";

function PublicPageNotFound() {
	const t = useTranslations("publicSite");

	return (
		<section className='flex min-h-screen items-center justify-center px-6 text-center'>
			<div className='space-y-2'>
				<h1 className='text-2xl font-semibold'>{t("notFound")}</h1>
				<p className='text-sm text-muted-foreground'>
					{t("notFoundDescription")}
				</p>
			</div>
		</section>
	);
}

export function PublicSiteView({
	subdomain,
	path,
}: {
	subdomain: string;
	path: string;
}) {
	const t = useTranslations("publicSite");
	const publicPageQuery = usePublicPage(subdomain, path);
	usePublicPageRealtime(subdomain, path, publicPageQuery.isSuccess ? publicPageQuery.data.page.id : undefined);

	if (publicPageQuery.isPending) {
		return <PublicPageSkeleton />;
	}

	if (publicPageQuery.isError) {
		if (
			isAxiosError(publicPageQuery.error) &&
			publicPageQuery.error.response?.status === 404
		) {
			return <PublicPageNotFound />;
		}

		return (
			<section className='flex min-h-screen items-center justify-center px-6 text-center'>
				<div className='space-y-4'>
					<div className='space-y-2'>
						<h1 className='text-2xl font-semibold'>
							{t("loadFailed")}
						</h1>
						<p className='text-sm text-muted-foreground'>
							{t("loadFailedDescription")}
						</p>
					</div>

					<Button
						type='button'
						variant='outline'
						disabled={publicPageQuery.isFetching}
						onClick={() => void publicPageQuery.refetch()}
					>
						{publicPageQuery.isFetching ? t("retrying") : t("retry")}
					</Button>
				</div>
			</section>
		);
	}

	return <PublicPage publicSite={publicPageQuery.data} />;
}

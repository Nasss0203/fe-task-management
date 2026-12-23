import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import type { useRouter } from "next/navigation";

export function prefetchRoute(
	router: ReturnType<typeof useRouter>,
	href: string,
) {
	router.prefetch(href, { kind: PrefetchKind.FULL });
}

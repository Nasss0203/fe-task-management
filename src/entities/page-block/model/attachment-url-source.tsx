"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";

export interface AttachmentUrlSource {
	scope: string;
	createDownloadUrl: (
		attachmentId: string,
	) => Promise<{ downloadUrl: string; expiresIn: number }>;
}

const AttachmentUrlSourceContext = createContext<AttachmentUrlSource | null>(
	null,
);

export const AttachmentUrlSourceProvider = AttachmentUrlSourceContext.Provider;

const SIGNED_URL_STALE_MS = 4 * 60 * 1000;

export function useAttachmentDownloadUrl(attachmentId: string) {
	const source = useContext(AttachmentUrlSourceContext);

	return useQuery({
		enabled: Boolean(source && attachmentId),
		queryKey: ["attachment-download-url", source?.scope, attachmentId],
		queryFn: () => source!.createDownloadUrl(attachmentId),
		staleTime: SIGNED_URL_STALE_MS,
		retry: false,
	});
}

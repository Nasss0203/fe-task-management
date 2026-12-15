"use client";

import { type ReactNode, useState } from "react";

interface ImageWithFallbackProps {
	src: string;
	className?: string;
	wrapperClassName?: string;
	fallback?: ReactNode;
}

export function ImageWithFallback({
	src,
	className,
	wrapperClassName,
	fallback = null,
}: ImageWithFallbackProps) {
	const [failedSrc, setFailedSrc] = useState<string | null>(null);

	if (failedSrc === src) return fallback;

	const image = (
		// eslint-disable-next-line @next/next/no-img-element
		<img
			src={src}
			alt=''
			loading='lazy'
			decoding='async'
			className={className}
			onError={() => setFailedSrc(src)}
		/>
	);

	return wrapperClassName ? <div className={wrapperClassName}>{image}</div> : image;
}

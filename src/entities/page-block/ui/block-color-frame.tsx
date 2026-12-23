import type { ReactNode } from "react";

import { getBlockColorProps } from "../lib/block-colors";

interface BlockColorFrameProps {
	block: { type: string; style_config: Record<string, unknown> | null };
	children: ReactNode;
}

export function BlockColorFrame({ block, children }: BlockColorFrameProps) {
	const colorProps = getBlockColorProps(block.type, block.style_config);
	return colorProps ? <div {...colorProps}>{children}</div> : children;
}

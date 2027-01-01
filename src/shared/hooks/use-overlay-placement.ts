import { useIsMobile } from "./use-mobile";

type OverlaySide = "top" | "right" | "bottom" | "left";

const MOBILE_COLLISION_PADDING = 12;

export function useOverlayPlacement<Padding>(
	side: OverlaySide | undefined,
	collisionPadding: Padding | undefined,
) {
	const isMobile = useIsMobile();

	if (!isMobile) return { side, collisionPadding };

	return {
		side: side === "left" || side === "right" ? ("bottom" as const) : side,
		collisionPadding: collisionPadding ?? MOBILE_COLLISION_PADDING,
	};
}

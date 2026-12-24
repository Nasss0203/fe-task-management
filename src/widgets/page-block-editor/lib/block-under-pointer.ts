import type { CollisionDetection } from "@dnd-kit/core";

const HALF_ROW_GAP = 4;

export const blockUnderPointer: CollisionDetection = ({
	droppableContainers,
	droppableRects,
	pointerCoordinates,
}) => {
	if (!pointerCoordinates) return [];
	const { x, y } = pointerCoordinates;

	return droppableContainers
		.flatMap(({ id }) => {
			const rect = droppableRects.get(id);
			const isHit =
				rect &&
				x >= rect.left &&
				x <= rect.right &&
				y >= rect.top - HALF_ROW_GAP &&
				y <= rect.bottom + HALF_ROW_GAP;
			return isHit ? [{ id, area: rect.width * rect.height }] : [];
		})
		.sort((a, b) => a.area - b.area);
};

import type { CollisionDetection } from "@dnd-kit/core";

export type BoardDropData =
	| { type: "column" }
	| { type: "card"; columnId: string };

export const boardDropTarget: CollisionDetection = ({
	active,
	collisionRect,
	droppableContainers,
	droppableRects,
	pointerCoordinates,
}) => {
	const { x, y } = pointerCoordinates ?? {
		x: collisionRect.left + collisionRect.width / 2,
		y: collisionRect.top + collisionRect.height / 2,
	};
	const targets = droppableContainers.flatMap(({ id, data }) => {
		const rect = droppableRects.get(id);
		return rect
			? [{ id, rect, data: data.current as BoardDropData | undefined }]
			: [];
	});

	const [column] = targets
		.filter(({ data }) => data?.type === "column")
		.map(({ id, rect }) => ({
			id,
			distance: Math.max(rect.left - x, x - rect.right, 0),
		}))
		.sort((a, b) => a.distance - b.distance);
	if (!column) return [];

	const [nextCard] = targets
		.filter(
			({ id, rect, data }) =>
				id !== active.id &&
				data?.type === "card" &&
				data.columnId === column.id &&
				rect.top + rect.height / 2 > y,
		)
		.sort((a, b) => a.rect.top - b.rect.top);

	return [{ id: nextCard?.id ?? column.id }];
};

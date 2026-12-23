import { type PointerEvent as ReactPointerEvent, useState } from "react";

import type { TableAxis } from "@/entities/page-block/lib/simple-table";

interface TableDrag {
	axis: TableAxis;
	from: number;
	to: number;
}

function getMiddle(element: Element, axis: TableAxis) {
	const { top, left, width, height } = element.getBoundingClientRect();
	return axis === "row" ? top + height / 2 : left + width / 2;
}

export function useTableReorder(
	onMove: (axis: TableAxis, from: number, to: number) => void,
) {
	const [drag, setDrag] = useState<TableDrag | null>(null);

	const startDrag = (
		event: ReactPointerEvent<HTMLElement>,
		axis: TableAxis,
		from: number,
	) => {
		const table = event.currentTarget.closest("table");
		if (event.button !== 0 || !table) return;
		event.preventDefault();

		const lines = [...(axis === "row" ? table.rows : table.rows[0].cells)];
		const listeners = new AbortController();
		let to = from;

		const stop = () => {
			listeners.abort();
			document.body.style.cursor = "";
			setDrag(null);
		};
		const move = ({ clientX, clientY }: PointerEvent) => {
			const pointer = axis === "row" ? clientY : clientX;
			to = lines.filter(
				(line, index) => index !== from && getMiddle(line, axis) < pointer,
			).length;
			setDrag({ axis, from, to });
		};
		const drop = () => {
			stop();
			if (to !== from) onMove(axis, from, to);
		};
		const cancel = (keyEvent: KeyboardEvent) => {
			if (keyEvent.key === "Escape") stop();
		};

		const { signal } = listeners;
		document.body.style.cursor = "grabbing";
		document.addEventListener("pointermove", move, { signal });
		document.addEventListener("pointerup", drop, { signal });
		document.addEventListener("pointercancel", stop, { signal });
		document.addEventListener("keydown", cancel, { signal });
	};

	return { drag, startDrag };
}

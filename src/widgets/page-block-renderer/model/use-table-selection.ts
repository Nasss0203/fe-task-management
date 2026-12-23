import {
	type PointerEvent as ReactPointerEvent,
	type RefObject,
	useEffect,
	useEffectEvent,
	useState,
} from "react";

import type {
	TablePosition,
	TableRange,
} from "@/entities/page-block/lib/simple-table";

function readPosition(element: Element | null | undefined) {
	const cell = element?.closest<HTMLElement>("td[data-row]");
	return cell
		? { row: Number(cell.dataset.row), column: Number(cell.dataset.column) }
		: null;
}

export function useTableSelection(
	rootRef: RefObject<HTMLElement | null>,
	getCopiedText: (range: TableRange) => string,
) {
	const [range, setRange] = useState<TableRange | null>(null);
	const hasRange = range !== null;

	const copy = useEffectEvent((event: ClipboardEvent) => {
		if (!range || !rootRef.current?.contains(document.activeElement)) return;
		event.preventDefault();
		event.clipboardData?.setData("text/plain", getCopiedText(range));
	});

	useEffect(() => {
		if (!hasRange) return;

		const clearOutside = ({ target }: PointerEvent) => {
			const element = target as Element;
			if (
				!rootRef.current?.contains(element) &&
				!element.closest("[data-radix-popper-content-wrapper]")
			) {
				setRange(null);
			}
		};
		const handleCopy = (event: ClipboardEvent) => copy(event);

		document.addEventListener("pointerdown", clearOutside);
		document.addEventListener("copy", handleCopy);
		return () => {
			document.removeEventListener("pointerdown", clearOutside);
			document.removeEventListener("copy", handleCopy);
		};
	}, [hasRange, rootRef]);

	const startSweep = (event: ReactPointerEvent, from: TablePosition) => {
		if (event.button !== 0 || event.pointerType === "touch") return;
		setRange(null);

		const listeners = new AbortController();
		let isSweeping = false;

		const stop = () => {
			listeners.abort();
			document.body.style.userSelect = "";
		};
		const move = ({ buttons, clientX, clientY }: PointerEvent) => {
			if (buttons === 0) return stop();

			const element = document.elementFromPoint(clientX, clientY);
			const to = readPosition(element);
			if (!to || !rootRef.current?.contains(element)) return;
			if (!isSweeping) {
				if (to.row === from.row && to.column === from.column) return;
				isSweeping = true;
				document.body.style.userSelect = "none";
				rootRef.current.focus({ preventScroll: true });
				window.getSelection()?.removeAllRanges();
			}
			setRange({ from, to });
		};

		const { signal } = listeners;
		document.addEventListener("pointermove", move, { signal });
		document.addEventListener("pointerup", stop, { signal });
		document.addEventListener("pointercancel", stop, { signal });
	};

	return { range, setRange, startSweep };
}

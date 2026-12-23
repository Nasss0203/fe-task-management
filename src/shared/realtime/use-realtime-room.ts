"use client";

import { useEffect, useRef } from "react";

import { type RealtimeEvent, subscribeRealtimeRoom } from "./realtime-client";

export function useRealtimeRoom(
	room: string | null | undefined,
	onEvent: (event: RealtimeEvent) => void,
	onLeave?: () => void,
) {
	const onEventRef = useRef(onEvent);
	const onLeaveRef = useRef(onLeave);

	useEffect(() => {
		onEventRef.current = onEvent;
		onLeaveRef.current = onLeave;
	});

	useEffect(() => {
		if (!room) {
			return;
		}

		const unsubscribe = subscribeRealtimeRoom(room, (event) =>
			onEventRef.current(event),
		);

		return () => {
			unsubscribe();
			onLeaveRef.current?.();
		};
	}, [room]);
}

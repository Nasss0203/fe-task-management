"use client";

import { useEffect, useRef } from "react";

import { type RealtimeEvent, subscribeRealtimeRoom } from "./realtime-client";

export function useRealtimeRoom(
	room: string | null | undefined,
	onEvent: (event: RealtimeEvent) => void,
) {
	const onEventRef = useRef(onEvent);

	useEffect(() => {
		onEventRef.current = onEvent;
	});

	useEffect(() => {
		if (!room) {
			return;
		}

		return subscribeRealtimeRoom(room, (event) => onEventRef.current(event));
	}, [room]);
}

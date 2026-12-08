"use client";

import { io, type Socket } from "socket.io-client";

export const REALTIME_RESYNC = "realtime.resync";

export type RealtimeEvent = {
	room: string;
	type: string;
	payload: Record<string, unknown>;
};

type RoomListener = (event: RealtimeEvent) => void;

const REALTIME_NAMESPACE = "/realtime";

const roomListeners = new Map<string, Set<RoomListener>>();
const pageViewersByRoom = new Map<string, RealtimeEvent>();
let socket: Socket | null = null;
let accessToken: string | null = null;
let hasConnectedBefore = false;

function realtimeOrigin(): string | null {
	const url = process.env.NEXT_PUBLIC_REALTIME_URL;

	if (!url) {
		return null;
	}

	try {
		return new URL(url).origin;
	} catch {
		return null;
	}
}

function isJoinable(room: string) {
	return !room.startsWith("user:");
}

function notifyRoom(event: RealtimeEvent) {
	roomListeners.get(event.room)?.forEach((listener) => listener(event));
}

function handleConnect(current: Socket) {
	roomListeners.forEach((_listeners, room) => {
		if (isJoinable(room)) {
			current.emit("join", { room });
		}
	});

	if (hasConnectedBefore) {
		roomListeners.forEach((_listeners, room) =>
			notifyRoom({ room, type: REALTIME_RESYNC, payload: {} }),
		);
	}

	hasConnectedBefore = true;
}

function openSocket(origin: string) {
	const next = io(`${origin}${REALTIME_NAMESPACE}`, {
		transports: ["websocket"],
		auth: (callback) => callback({ token: accessToken }),
	});

	next.on("connect", () => handleConnect(next));
	next.on("disconnect", () => pageViewersByRoom.clear());
	next.on("event", (event: RealtimeEvent) => {
		if (event.room.startsWith("presence:") && roomListeners.has(event.room)) {
			pageViewersByRoom.set(event.room, event);
		}
		notifyRoom(event);
	});

	return next;
}

export function setRealtimeAccessToken(token: string | null) {
	const origin = realtimeOrigin();

	if (!origin || token === accessToken) {
		return;
	}

	accessToken = token;

	if (!token) {
		socket?.disconnect();
		socket = null;
		hasConnectedBefore = false;
		return;
	}

	if (!socket) {
		socket = openSocket(origin);
		return;
	}

	if (socket.connected) {
		socket.disconnect().connect();
		return;
	}

	if (!socket.active) {
		socket.connect();
	}
}

export function getRealtimeSocketId(): string | undefined {
	return socket?.connected ? socket.id : undefined;
}

export function subscribeRealtimeRoom(room: string, listener: RoomListener) {
	let listeners = roomListeners.get(room);

	if (!listeners) {
		listeners = new Set();
		roomListeners.set(room, listeners);

		if (socket?.connected && isJoinable(room)) {
			socket.emit("join", { room });
		}
	}

	listeners.add(listener);
	const viewers = pageViewersByRoom.get(room);
	if (viewers) listener(viewers);

	return () => {
		listeners.delete(listener);

		if (listeners.size > 0) {
			return;
		}

		roomListeners.delete(room);
		pageViewersByRoom.delete(room);

		if (socket?.connected && isJoinable(room)) {
			socket.emit("leave", { room });
		}
	};
}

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

function isPublicRoom(room: string) {
	return room.startsWith("public-page:");
}

function isJoinable(room: string) {
	return isPublicRoom(room) || (accessToken !== null && !room.startsWith("user:"));
}

function hasPublicListeners() {
	return Array.from(roomListeners.keys()).some(isPublicRoom);
}

function closeSocket() {
	socket?.disconnect();
	socket = null;
	pageViewersByRoom.clear();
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
			{
				if (accessToken || isPublicRoom(room)) {
					notifyRoom({ room, type: REALTIME_RESYNC, payload: {} });
				}
			},
		);
	}

	hasConnectedBefore = true;
}

function openSocket(origin: string) {
	const next = io(`${origin}${REALTIME_NAMESPACE}`, {
		transports: ["websocket"],
		auth: (callback) => callback(accessToken ? { token: accessToken } : {}),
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

	const switchedIdentity = Boolean(accessToken) !== Boolean(token);
	accessToken = token;

	if (!token && !hasPublicListeners()) {
		closeSocket();
		hasConnectedBefore = false;
		return;
	}

	if (socket && switchedIdentity && hasPublicListeners()) {
		closeSocket();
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

export type BlockDraft = {
	pageId: string;
	blockId: string;
	rowId: string | null;
	text: string;
};

export function sendBlockDraft(draft: BlockDraft) {
	if (accessToken && socket?.connected) {
		socket.emit("block.draft", draft);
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
	if (!socket && isPublicRoom(room)) {
		const origin = realtimeOrigin();
		if (origin) socket = openSocket(origin);
	}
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
		if (!accessToken && !hasPublicListeners()) {
			closeSocket();
			hasConnectedBefore = false;
		}
	};
}

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (...args: unknown[]) => void;

class FakeSocket {
	connected = false;
	active = false;
	id = "socket-1";
	emitted: Array<[string, unknown]> = [];
	private handlers = new Map<string, Handler[]>();

	on(event: string, handler: Handler) {
		this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
		return this;
	}

	emit(event: string, payload: unknown) {
		this.emitted.push([event, payload]);
		return this;
	}

	disconnect() {
		this.connected = false;
		return this;
	}

	connect() {
		return this;
	}

	serverSends(event: string, ...args: unknown[]) {
		if (event === "connect") {
			this.connected = true;
		}
		this.handlers.get(event)?.forEach((handler) => handler(...args));
	}
}

const mocks = vi.hoisted(() => ({
	io: vi.fn(),
	sockets: [] as unknown[],
}));

vi.mock("socket.io-client", () => ({ io: mocks.io }));

const PAGE_ROOM = "page:11111111-1111-4111-8111-111111111111";
const PRESENCE_ROOM = "presence:11111111-1111-4111-8111-111111111111";

async function loadClient() {
	vi.resetModules();
	return import("@/shared/realtime/realtime-client");
}

describe("realtime client", () => {
	beforeEach(() => {
		mocks.sockets.length = 0;
		mocks.io.mockReset();
		mocks.io.mockImplementation(() => {
			const socket = new FakeSocket();
			mocks.sockets.push(socket);
			return socket;
		});
		vi.stubEnv("NEXT_PUBLIC_REALTIME_URL", "https://api.example.test");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	const socketAt = (index: number) => mocks.sockets[index] as FakeSocket;

	it("opens a guest socket only for public rooms and switches authentication", async () => {
		const client = await loadClient();
		const publicRoom = "public-" + PAGE_ROOM;
		const privateListener = vi.fn();
		client.subscribeRealtimeRoom(PAGE_ROOM, privateListener);
		expect(mocks.io).not.toHaveBeenCalled();

		const leave = client.subscribeRealtimeRoom(publicRoom, vi.fn());
		const guest = socketAt(0);
		guest.serverSends("connect");
		const guestAuth = vi.fn();
		const options = mocks.io.mock.calls[0][1] as { auth: (cb: (data: unknown) => void) => void };
		options.auth(guestAuth);
		expect(guestAuth).toHaveBeenCalledWith({});
		expect(guest.emitted).toEqual([["join", { room: publicRoom }]]);

		client.setRealtimeAccessToken("token-a");
		expect(guest.connected).toBe(false);
		const member = socketAt(1);
		member.serverSends("connect");
		const memberAuth = vi.fn();
		(mocks.io.mock.calls[1][1] as typeof options).auth(memberAuth);
		expect(memberAuth).toHaveBeenCalledWith({ token: "token-a" });
		expect(member.emitted).toContainEqual(["join", { room: PAGE_ROOM }]);
		expect(member.emitted).toContainEqual(["join", { room: publicRoom }]);

		client.setRealtimeAccessToken(null);
		expect(member.connected).toBe(false);
		const loggedOut = socketAt(2);
		loggedOut.serverSends("connect");
		expect(loggedOut.emitted).toEqual([["join", { room: publicRoom }]]);

		leave();
		expect(loggedOut.connected).toBe(false);
	});

	it("does not open a socket without NEXT_PUBLIC_REALTIME_URL", async () => {
		vi.stubEnv("NEXT_PUBLIC_REALTIME_URL", "");
		const client = await loadClient();

		client.setRealtimeAccessToken("token-a");

		expect(mocks.io).not.toHaveBeenCalled();
		expect(client.getRealtimeSocketId()).toBeUndefined();
	});

	it("opens one websocket to the realtime namespace and sends the current token", async () => {
		const client = await loadClient();

		client.setRealtimeAccessToken("token-a");

		expect(mocks.io).toHaveBeenCalledTimes(1);
		const [url, options] = mocks.io.mock.calls[0] as [
			string,
			{ transports: string[]; auth: (cb: (data: unknown) => void) => void },
		];
		expect(url).toBe("https://api.example.test/realtime");
		expect(options.transports).toEqual(["websocket"]);
		const auth = vi.fn();
		options.auth(auth);
		expect(auth).toHaveBeenCalledWith({ token: "token-a" });
	});

	it("replays only the latest presence snapshot to a late room listener", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		socket.serverSends("connect");

		const first = client.subscribeRealtimeRoom(PRESENCE_ROOM, vi.fn());
		const pageListener = client.subscribeRealtimeRoom(PAGE_ROOM, vi.fn());
		const older = { room: PRESENCE_ROOM, type: "page.viewers", payload: { viewers: [] } };
		const event = { room: PRESENCE_ROOM, type: "page.viewers", payload: { viewers: [{ id: "one", username: "One" }] } };
		socket.serverSends("event", older);
		socket.serverSends("event", event);
		socket.serverSends("event", { room: PAGE_ROOM, type: "comment.changed", payload: {} });

		const listener = vi.fn();
		const second = client.subscribeRealtimeRoom(PRESENCE_ROOM, listener);
		expect(listener.mock.calls).toEqual([[event]]);
		const latePageListener = vi.fn();
		client.subscribeRealtimeRoom(PAGE_ROOM, latePageListener);
		expect(latePageListener).not.toHaveBeenCalled();
		expect(socket.emitted).toEqual([
			["join", { room: PRESENCE_ROOM }],
			["join", { room: PAGE_ROOM }],
		]);

		first();
		second();
		pageListener();
		listener.mockClear();
		client.subscribeRealtimeRoom(PRESENCE_ROOM, listener);
		expect(listener).not.toHaveBeenCalled();
	});

	it("joins a room once for several listeners and leaves after the last one", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		socket.serverSends("connect");

		const first = client.subscribeRealtimeRoom(PAGE_ROOM, vi.fn());
		const second = client.subscribeRealtimeRoom(PAGE_ROOM, vi.fn());
		first();

		expect(socket.emitted).toEqual([["join", { room: PAGE_ROOM }]]);

		second();
		expect(socket.emitted).toEqual([
			["join", { room: PAGE_ROOM }],
			["leave", { room: PAGE_ROOM }],
		]);
	});

	it("never asks to join a user room", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		socket.serverSends("connect");

		client.subscribeRealtimeRoom("user:u-1", vi.fn());

		expect(socket.emitted).toEqual([]);
	});

	it("delivers an event only to listeners of its room", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		const onPage = vi.fn();
		const onUser = vi.fn();
		client.subscribeRealtimeRoom(PAGE_ROOM, onPage);
		client.subscribeRealtimeRoom("user:u-1", onUser);

		const event = { room: PAGE_ROOM, type: "page-block.changed", payload: {} };
		socket.serverSends("event", event);

		expect(onPage).toHaveBeenCalledWith(event);
		expect(onUser).not.toHaveBeenCalled();
	});

	it("rejoins rooms and asks listeners to resync after a reconnect, not on the first connect", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		const listener = vi.fn();
		client.subscribeRealtimeRoom(PAGE_ROOM, listener);

		socket.serverSends("connect");
		expect(listener).not.toHaveBeenCalled();

		socket.serverSends("connect");
		expect(listener).toHaveBeenCalledWith({
			room: PAGE_ROOM,
			type: client.REALTIME_RESYNC,
			payload: {},
		});
		expect(socket.emitted).toEqual([
			["join", { room: PAGE_ROOM }],
			["join", { room: PAGE_ROOM }],
		]);
	});

	it("exposes the socket id only while connected and closes on sign-out", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);

		expect(client.getRealtimeSocketId()).toBeUndefined();
		socket.serverSends("connect");
		expect(client.getRealtimeSocketId()).toBe("socket-1");

		client.setRealtimeAccessToken(null);
		expect(client.getRealtimeSocketId()).toBeUndefined();
		expect(socket.connected).toBe(false);
	});

	it("reconnects the same socket with the new token after a refresh", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		socket.serverSends("connect");
		const disconnect = vi.spyOn(socket, "disconnect");
		const connect = vi.spyOn(socket, "connect");

		client.setRealtimeAccessToken("token-b");

		expect(mocks.io).toHaveBeenCalledTimes(1);
		expect(disconnect).toHaveBeenCalledTimes(1);
		expect(connect).toHaveBeenCalledTimes(1);
		const [, options] = mocks.io.mock.calls[0] as [
			string,
			{ auth: (cb: (data: unknown) => void) => void },
		];
		const auth = vi.fn();
		options.auth(auth);
		expect(auth).toHaveBeenCalledWith({ token: "token-b" });
	});
	it("lets a handshake in flight pick up the new token instead of restarting it", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		socket.active = true;
		const disconnect = vi.spyOn(socket, "disconnect");
		const connect = vi.spyOn(socket, "connect");

		client.setRealtimeAccessToken("token-b");

		expect(disconnect).not.toHaveBeenCalled();
		expect(connect).not.toHaveBeenCalled();
	});

	it("retries a socket that gave up after a refused handshake", async () => {
		const client = await loadClient();
		client.setRealtimeAccessToken("token-a");
		const socket = socketAt(0);
		const connect = vi.spyOn(socket, "connect");

		client.setRealtimeAccessToken("token-b");

		expect(connect).toHaveBeenCalledTimes(1);
	});
});

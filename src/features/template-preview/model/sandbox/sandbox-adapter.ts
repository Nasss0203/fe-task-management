import {
	AxiosError,
	type AxiosAdapter,
	type AxiosResponse,
	type InternalAxiosRequestConfig,
	getAdapter,
} from "axios";

import instance from "@/shared/api/api-client";

import { handleSandboxRequest } from "./sandbox-router";
import type { SandboxState } from "./snapshot-to-sandbox";

interface SandboxStore {
	get: () => SandboxState | null;
	set: (state: SandboxState) => void;
}

function requestPath(config: InternalAxiosRequestConfig): string {
	const url = config.url ?? "";
	if (!/^https?:\/\//i.test(url)) return url.startsWith("/") ? url : `/${url}`;
	const base = config.baseURL ? new URL(config.baseURL).pathname.replace(/\/+$/, "") : "";
	const path = new URL(url).pathname;
	return base && path.startsWith(base) ? path.slice(base.length) : path;
}

const BACKEND_WRITE_PATH =
	/^\/templates\/(?:[\w-]+\/purchases|purchases\/[\w-]+\/checkout|[\w-]+\/versions\/[\w-]+\/use)$/;

function requestBody(data: unknown): unknown {
	if (typeof data !== "string") return data;
	try {
		return JSON.parse(data);
	} catch {
		return data;
	}
}

function settle(
	config: InternalAxiosRequestConfig,
	status: number,
	data: unknown,
): AxiosResponse {
	if (status >= 400 && process.env.NODE_ENV !== "production") {
		console.warn("[template-demo]", status, config.method?.toUpperCase(), requestPath(config));
	}
	const response: AxiosResponse = {
		data: status < 400 ? { statusCode: status, message: "OK", data } : data,
		status,
		statusText: status < 400 ? "OK" : "Not Found",
		headers: {},
		config,
		request: {},
	};
	if (status >= 400) {
		throw new AxiosError(
			`Template demo: request failed with status ${status}`,
			AxiosError.ERR_BAD_REQUEST,
			config,
			{},
			response,
		);
	}
	return response;
}

export function createSandboxAdapter(store: SandboxStore, fallback: AxiosAdapter): AxiosAdapter {
	return async (config) => {
		const method = (config.method ?? "get").toUpperCase();
		const state = store.get();
		const path = requestPath(config);

		if (method === "POST" && BACKEND_WRITE_PATH.test(path)) {
			return fallback(config);
		}

		if (state) {
			const result = handleSandboxRequest(state, {
				method,
				path,
				body: requestBody(config.data),
			});
			if (result) {
				store.set(result.state);
				return settle(config, result.status, result.data);
			}
		}

		if (method !== "GET") {
			return settle(config, 403, { message: "Saving is disabled in the template demo" });
		}

		return fallback(config);
	};
}

export function installSandboxAdapter(store: SandboxStore): () => void {
	const original = instance.defaults.adapter;
	instance.defaults.adapter = createSandboxAdapter(store, getAdapter(original));
	return () => {
		instance.defaults.adapter = original;
	};
}

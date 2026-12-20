import { spawn, spawnSync } from "node:child_process";
import { connect } from "node:net";
import { fileURLToPath } from "node:url";

const frontendDir = fileURLToPath(new URL("..", import.meta.url));
const backendDir = fileURLToPath(
	new URL("../../be-task-management", import.meta.url),
);
const redisContainer = "taskmanly-e2e-redis";
const databaseTarget = {
	DB_HOST: "localhost",
	DB_PORT: "5432",
	DB_NAME: "taskmanly_e2e_test",
};

function isPortInUse(port) {
	return new Promise((resolve) => {
		const socket = connect({ port, host: "localhost" });
		socket.once("connect", () => {
			socket.destroy();
			resolve(true);
		});
		socket.once("error", () => resolve(false));
	});
}

async function assertPortsFree() {
	for (const port of [3100, 6380, 8081]) {
		if (await isPortInUse(port)) {
			throw new Error(`E2E refused: port ${port} is already in use`);
		}
	}
}

function docker(args) {
	return spawnSync("docker", args, { stdio: ["ignore", "ignore", "inherit"] });
}

function startRedis() {
	const result = docker([
		"run", "--detach", "--rm", "--pull", "never",
		"--name", redisContainer,
		"--publish", "127.0.0.1:6380:6379",
		"redis:7-alpine",
		"redis-server", "--save", "", "--appendonly", "no",
	]);

	if (result.status !== 0) {
		throw new Error("E2E Redis could not start. Is Docker Desktop running?");
	}
}

function run(command, args, options) {
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, { stdio: "inherit", ...options });
		child.once("error", reject);
		child.once("exit", (code) => resolve(code ?? 1));
	});
}

async function main() {
	await assertPortsFree();
	startRedis();

	try {
		const prepared = await run(
			process.execPath,
			["-r", "ts-node/register/transpile-only", "scripts/e2e-backend.ts", "prepare"],
			{ cwd: backendDir, env: { ...process.env, ...databaseTarget } },
		);

		if (prepared !== 0) {
			throw new Error("E2E database preparation failed");
		}

		return await run(
			process.execPath,
			["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
			{ cwd: frontendDir, env: { ...process.env, ...databaseTarget } },
		);
	} finally {
		docker(["stop", redisContainer]);
	}
}

process.on("SIGINT", () => {});

try {
	process.exitCode = await main();
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
}

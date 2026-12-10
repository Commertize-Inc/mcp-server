/**
 * PUBLIC STRINGS — the approved wording, pinned byte for byte.
 *
 * Each public string this repository publishes (README title and line 3,
 * package.json description, the platform_info tool description, the
 * platform_info text, the standing disclaimer) must hash to the sha256 the
 * approved block lists for it. The block's file hashes are pinned below by
 * their first 16 hex digits (64 bits; a full 64-hex literal reads as key-shaped
 * to the public-repo leak check); a changed byte anywhere (including a trailing newline) fails.
 *
 * Strings are read where a client or directory reads them: the files on disk
 * and, for tool text, the running server over stdio.
 * Run directly: node test/public-strings.mjs
 */

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import { check, connect, resetCounters, section, summary } from "./harness.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sha256 = (s) => createHash("sha256").update(s, "utf8").digest("hex").slice(0, 16);

/** Approved block r1, file hashes (SHA256SUMS). */
const BLOCK = {
	R0: "f7118fc9c3a9dfcd",
	R1: "ea32ac4c70236ae4",
	PJ1: "aaaaf511643b6495",
	PI1: "c4922dcb5203efff",
	PI2: "525d1ad864ea9b7e",
};

const pin = (id, label, value) => {
	const got = typeof value === "string" ? sha256(value) : "(not a string)";
	check(`${id} ${label}: sha256 matches the approved block`, got === BLOCK[id], `got ${got}`);
};

resetCounters();

section("README");
{
	const lines = (await readFile(path.join(ROOT, "README.md"), "utf8")).split("\n");
	pin("R0", "README title (line 1)", lines[0]);
	pin("R1", "README line 3", lines[2]);
}

section("package.json");
{
	const pkg = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
	pin("PJ1", "package.json description", pkg.description);
}

section("served by a default server (stdio)");
{
	const client = await connect();
	const { tools } = await client.listTools();
	const info = tools.find((t) => t.name === "platform_info");
	check("platform_info is listed (control)", info != null);
	pin("PI1", "platform_info tool description", info?.description);
	const res = await client.callTool({ name: "platform_info", arguments: {} });
	pin("PI2", "platform_info markdown as served", res.structuredContent?.markdown);
	await client.close();
}

section("content/platform-info.md");
{
	pin("PI2", "file on disk", await readFile(path.join(ROOT, "content", "platform-info.md"), "utf8"));
}

section("control: the hash check refuses a one-byte change");
{
	const lines = (await readFile(path.join(ROOT, "README.md"), "utf8")).split("\n");
	check("R1 with a trailing newline does not match", sha256(`${lines[2]}\n`) !== BLOCK.R1);
	check("R0 with one byte dropped does not match", sha256(lines[0].slice(0, -1)) !== BLOCK.R0);
}

process.exit(summary("public strings") === 0 ? 0 : 1);

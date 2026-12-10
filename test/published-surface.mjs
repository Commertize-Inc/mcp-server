/**
 * PUBLISHED SURFACE — what a directory re-sync of this repository would read.
 *
 * Directories introspect a default, unconfigured server (`tools/list`,
 * `platform_info`). That surface is exactly get_news, get_article and
 * platform_info, the README's tool table. The offering, sponsor and screener
 * tools are gated at REGISTRATION on the offerings gate, so by default they
 * are neither listed nor callable.
 *
 * Every check runs the real built server over a real stdio client. A positive
 * control opens the gate so the "absent" rows are about the gate, not about a
 * server that failed to register anything.
 *
 * Offline: no call in this suite reaches the upstream (gated tools are
 * refused by the protocol, platform_info is bundled text).
 * Run directly: node test/published-surface.mjs
 */

import { readFile } from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import { check, connect, resetCounters, section, summary } from "./harness.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const PUBLISHED = ["get_article", "get_news", "platform_info"];
const GATED = [
	["list_offerings", {}],
	["get_offering", { offering_id: "anything" }],
	["search_offerings", {}],
	["compare_offerings", { offering_ids: ["a", "b"] }],
	["list_sponsors", {}],
	["get_sponsor", { sponsor: "sp-1" }],
];

/* Pinned closed: an ENABLE flag in the ambient shell must not leak in.
 * The base URL is a reserved .invalid name (RFC 2606): nothing resolves it. */
const CLOSED = {
	COMMERTIZE_API_BASE_URL: "http://upstream.invalid",
	COMMERTIZE_MCP_ENABLE_OFFERINGS: "",
	COMMERTIZE_MCP_DISABLE_OFFERINGS: "",
	COMMERTIZE_MCP_ENABLE_MEMO: "",
	COMMERTIZE_MCP_ENABLE_DISCLOSURE: "",
	COMMERTIZE_MCP_ENABLE_INQUIRY: "",
	COMMERTIZE_MCP_ENABLE_SANDBOX: "",
	COMMERTIZE_MCP_ENABLE_X402: "",
	COMMERTIZE_MCP_ENABLE_PLATFORM_READS: "",
};

/* The README's `## Tools` table, in file order. */
const readmeTools = async () => {
	const lines = (await readFile(path.join(ROOT, "README.md"), "utf8")).split("\n");
	const start = lines.indexOf("## Tools");
	const table = [];
	for (let i = start + 1; start >= 0 && i < lines.length && !lines[i].startsWith("## "); i++) {
		const m = /^\| `([a-z_0-9]+)` \|/.exec(lines[i]);
		if (m) table.push(m[1]);
	}
	return table;
};

resetCounters();

section("1. default tools/list is exactly the three published tools");
{
	const client = await connect(CLOSED);
	const listed = (await client.listTools()).tools.map((t) => t.name).sort();
	check("tools/list === get_article, get_news, platform_info", JSON.stringify(listed) === JSON.stringify(PUBLISHED), listed.join(","));
	for (const [name] of GATED) {
		check(`${name} absent from tools/list`, !listed.includes(name));
	}
	const table = (await readmeTools()).sort();
	check("README tool table === default tools/list (exact set)", JSON.stringify(table) === JSON.stringify(listed), table.join(","));
	await client.close();
}

section("2. gated tools cannot be called by default");
{
	const client = await connect(CLOSED);
	for (const [name, args] of GATED) {
		const res = await client.callTool({ name, arguments: args });
		check(
			`${name}: protocol refusal, no envelope`,
			res.isError === true &&
				res.structuredContent === undefined &&
				/-32602|not found/i.test(res.content?.[0]?.text ?? ""),
			JSON.stringify(res).slice(0, 200)
		);
	}
	await client.close();
}

section("3. platform_info reports the same three tools");
{
	const client = await connect(CLOSED);
	const res = await client.callTool({ name: "platform_info", arguments: {} });
	const p = res.structuredContent ?? {};
	check("platform_info returned markdown (control)", typeof p.markdown === "string" && p.markdown.length > 0);
	check(
		"platform_info.capabilities.tools === the three",
		JSON.stringify([...(p.capabilities?.tools ?? [])].sort()) === JSON.stringify(PUBLISHED),
		JSON.stringify(p.capabilities?.tools)
	);
	await client.close();
}

section("4. control: the gate, and only the gate, hides the six");
{
	const client = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_OFFERINGS: "1" });
	const listed = (await client.listTools()).tools.map((t) => t.name);
	for (const [name] of GATED) {
		check(`${name} listed with ENABLE_OFFERINGS=1`, listed.includes(name));
	}
	const p = (await client.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check(
		"platform_info.capabilities.tools equals tools/list with the gate open",
		JSON.stringify([...(p.capabilities?.tools ?? [])].sort()) === JSON.stringify([...listed].sort()),
		JSON.stringify(p.capabilities?.tools)
	);
	await client.close();

	for (const junk of ["true", "yes", " 1", "1 "]) {
		const c = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_OFFERINGS: junk });
		const jl = (await c.listTools()).tools.map((t) => t.name).sort();
		check(`ENABLE_OFFERINGS=${JSON.stringify(junk)}: still the three`, JSON.stringify(jl) === JSON.stringify(PUBLISHED), jl.join(","));
		await c.close();
	}

	const killed = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_OFFERINGS: "1", COMMERTIZE_MCP_DISABLE_OFFERINGS: "1" });
	const kl = (await killed.listTools()).tools.map((t) => t.name).sort();
	check("DISABLE=1 beats ENABLE=1: back to the three", JSON.stringify(kl) === JSON.stringify(PUBLISHED), kl.join(","));
	await killed.close();
}

section("5. the disclosure opt-in cannot reopen an offering tool while the offerings gate is closed");
{
	/* get_disclosure_package reads offering data, so the offerings gate decides
	 * whether it exists, whatever the disclosure opt-in says. */
	for (const [label, env] of [
		["DISCLOSURE=1, offerings closed", { ...CLOSED, COMMERTIZE_MCP_ENABLE_DISCLOSURE: "1" }],
		[
			"DISCLOSURE=1, ENABLE_OFFERINGS=1 + kill switch",
			{
				...CLOSED,
				COMMERTIZE_MCP_ENABLE_DISCLOSURE: "1",
				COMMERTIZE_MCP_ENABLE_OFFERINGS: "1",
				COMMERTIZE_MCP_DISABLE_OFFERINGS: "1",
			},
		],
	]) {
		const c = await connect(env);
		const listed = (await c.listTools()).tools.map((t) => t.name).sort();
		check(`${label}: tools/list is exactly the three`, JSON.stringify(listed) === JSON.stringify(PUBLISHED), listed.join(","));
		const p = (await c.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
		check(
			`${label}: platform_info.capabilities.tools is exactly the three`,
			JSON.stringify([...(p.capabilities?.tools ?? [])].sort()) === JSON.stringify(PUBLISHED),
			JSON.stringify(p.capabilities?.tools)
		);
		await c.close();
	}
	// Control: both gates open, the tool is listed (the rows above are about the gate).
	const open = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_DISCLOSURE: "1", COMMERTIZE_MCP_ENABLE_OFFERINGS: "1" });
	const ol = (await open.listTools()).tools.map((t) => t.name);
	check("control: DISCLOSURE=1 + ENABLE_OFFERINGS=1 lists get_disclosure_package", ol.includes("get_disclosure_package"), ol.join(","));
	await open.close();
}

section("7. the kill switch fails closed: any non-empty value other than \"0\" disables");
{
	for (const v of ["true", "yes", "1 ", "1", "on"]) {
		const c = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_OFFERINGS: "1", COMMERTIZE_MCP_DISABLE_OFFERINGS: v });
		const listed = (await c.listTools()).tools.map((t) => t.name).sort();
		check(`ENABLE=1, DISABLE=${JSON.stringify(v)}: back to the three`, JSON.stringify(listed) === JSON.stringify(PUBLISHED), listed.join(","));
		await c.close();
	}
	// Controls: an empty or "0" kill switch leaves an opened gate open.
	for (const v of ["", "0"]) {
		const c = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_OFFERINGS: "1", COMMERTIZE_MCP_DISABLE_OFFERINGS: v });
		const listed = (await c.listTools()).tools.map((t) => t.name);
		check(
			`control: ENABLE=1, DISABLE=${JSON.stringify(v)}: the six offering tools are listed`,
			GATED.every(([name]) => listed.includes(name)),
			listed.join(",")
		);
		await c.close();
	}
}

section("8. platform_info says whether the surface needs a credential");
{
	// stdio: the local server needs no key.
	const c = await connect(CLOSED);
	const p = (await c.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check("stdio: capabilities.requires_authentication === false", p.capabilities?.requires_authentication === false, JSON.stringify(p.capabilities?.requires_authentication));
	await c.close();

	// http: the keyed deployment refuses every request without a bearer key,
	// so the same server built for that surface must say so.
	const { createServer } = await import(path.join(ROOT, "dist", "index.js"));
	const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
	const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
	const s = createServer("http");
	const [a, b] = InMemoryTransport.createLinkedPair();
	await s.connect(a);
	const h = new Client({ name: "published-surface", version: "0" });
	await h.connect(b);
	const hp = (await h.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check("http: platform_info answers (control)", typeof hp.markdown === "string" && hp.markdown.length > 0);
	check("http: capabilities.requires_authentication === true", hp.capabilities?.requires_authentication === true, JSON.stringify(hp.capabilities?.requires_authentication));
	await h.close();
}

section("9. can_transact follows the payment tool's registration");
{
	// Default: no payment tool, so nothing can transact.
	const d = await connect(CLOSED);
	const dp = (await d.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check("default: capabilities.can_transact === false", dp.capabilities?.can_transact === false, JSON.stringify(dp.capabilities?.can_transact));
	await d.close();
	// x402 on: x402_fetch relays a payment the caller signed, so the server
	// can complete a transaction and must say so.
	const x = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_X402: "1" });
	const xl = (await x.listTools()).tools.map((t) => t.name);
	const xp = (await x.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check("control: ENABLE_X402=1 lists x402_fetch", xl.includes("x402_fetch"), xl.join(","));
	check("ENABLE_X402=1: capabilities.can_transact === true", xp.capabilities?.can_transact === true, JSON.stringify(xp.capabilities?.can_transact));
	await x.close();
	// Kill switch on x402: back to false.
	const k = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_X402: "1", COMMERTIZE_MCP_DISABLE_X402: "1" });
	const kp = (await k.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check("ENABLE_X402=1 + DISABLE_X402=1: capabilities.can_transact === false", kp.capabilities?.can_transact === false, JSON.stringify(kp.capabilities?.can_transact));
	await k.close();

	// HTTP surface with x402 on: the payment tools are stdio-only, so the
	// keyed server neither lists x402_fetch nor claims it can transact.
	// Config is read at module load, so this runs in a child process with
	// its own environment.
	const { execFile } = await import("node:child_process");
	const { promisify } = await import("node:util");
	const probe = `
		const { createServer } = await import(${JSON.stringify(path.join(ROOT, "dist", "index.js"))});
		const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
		const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
		const s = createServer("http");
		const [a, b] = InMemoryTransport.createLinkedPair();
		await s.connect(a);
		const c = new Client({ name: "probe", version: "0" });
		await c.connect(b);
		const listed = (await c.listTools()).tools.map((t) => t.name);
		const p = (await c.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
		process.stdout.write(JSON.stringify({ listed, can_transact: p.capabilities?.can_transact }));
		await c.close();
	`;
	const { stdout } = await promisify(execFile)(process.execPath, ["--input-type=module", "-e", probe], {
		cwd: ROOT,
		env: { ...process.env, ...CLOSED, COMMERTIZE_MCP_ENABLE_X402: "1" },
	});
	const out = JSON.parse(stdout);
	check("http, ENABLE_X402=1: x402_fetch is not listed (control)", !out.listed.includes("x402_fetch"), out.listed.join(","));
	check("http, ENABLE_X402=1: capabilities.can_transact === false", out.can_transact === false, JSON.stringify(out.can_transact));
}

section("6. platform_info lists the platform read tools when they are registered");
{
	const c = await connect({ ...CLOSED, COMMERTIZE_MCP_ENABLE_PLATFORM_READS: "1" });
	const listed = (await c.listTools()).tools.map((t) => t.name).sort();
	const p = (await c.callTool({ name: "platform_info", arguments: {} })).structuredContent ?? {};
	check("control: platform reads add tools to tools/list", listed.length > PUBLISHED.length, listed.join(","));
	check(
		"PLATFORM_READS=1: platform_info.capabilities.tools equals tools/list",
		JSON.stringify([...(p.capabilities?.tools ?? [])].sort()) === JSON.stringify(listed),
		JSON.stringify(p.capabilities?.tools)
	);
	await c.close();
}

process.exit(summary("published surface") === 0 ? 0 : 1);

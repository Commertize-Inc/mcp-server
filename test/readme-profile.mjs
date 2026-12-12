/**
 * The public README is directory copy: Glama and other registries republish it
 * as-is. This suite pins three things about it.
 *
 *   1. The tools line is the cleared B4 string for the remote endpoint, and no
 *      tool this repo's server registers (default or gated: offering, sponsor,
 *      memo, inquiry, sandbox, x402) appears anywhere in the file.
 *   2. The title, description and closing lines are byte-identical to the
 *      certified strings (sha1 prefix ids), so an edit cannot drift them.
 *   3. glama.json is valid JSON naming the schema and at least one maintainer.
 */

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

import { check, connect, resetCounters, section, summary } from "./harness.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apx = (s) => "apx-" + createHash("sha1").update(s, "utf8").digest("hex").slice(0, 10);

const README = await readFile(path.join(ROOT, "README.md"), "utf8");
const lines = README.split("\n");

resetCounters();

section("certified strings, byte-exact");
{
	// Retired pin (g) title apx-63c25d432e: "Ruling A1 2026-12-12: title = B1 'Commertize public MCP server' (registry title)."
	check("title line is '# ' + apx-28ba49fa82 (B1)", lines[0].startsWith("# ") && apx(lines[0].slice(2)) === "apx-28ba49fa82", lines[0]);
	// Retired README-line pin (g) description apx-2965904744: "Ruling A1 2026-12-12: description = B2 (registry description), README and package.json."
	check("description line is apx-e6a64b525b (B2)", lines.some((l) => apx(l) === "apx-e6a64b525b"));
	// Retired pin (a1) disclaimer apx-92c1f4514d: "Ruling A1 2026-12-12: this disclaimer went with the RWA description; B2 does not mention assets, offerings or tokenizing."
	// Ruling A1.1 2026-12-12: package.json pin stays apx-2965904744 until the later package.json PR re-pins it to B2.
	const pkg = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
	check("package.json description is apx-2965904744", apx(pkg.description) === "apx-2965904744", pkg.description);
}

// Retired pin (d) tools table: "Ruling A1 2026-12-12: the README describes the remote endpoint; tools are the B4 line, re-verified via tools/list."
section("tools line = B4, byte-exact; no tool of this repo's server named");
const B4 =
	"Tools: work_board, work_task, passport_lookup, docs_search. It reads Commertize Work tasks, agent passport status and the docs; no tool signs, pays, or buys or sells anything.";
{
	const start = lines.indexOf("## Tools");
	check("README has a '## Tools' section", start >= 0);
	const toolsLines = [];
	for (let i = start + 1; i < lines.length && !lines[i].startsWith("## "); i++) toolsLines.push(lines[i]);
	check("B4 tools line is present byte-exact under '## Tools'", start >= 0 && toolsLines.includes(B4));

	// No registered or gated tool name of THIS repo's server may appear in the
	// file: the README describes the remote endpoint, not this code.
	const gatedClient = await connect({
		COMMERTIZE_MCP_ENABLE_OFFERINGS: "1",
		COMMERTIZE_MCP_ENABLE_SANDBOX: "1",
		COMMERTIZE_MCP_ENABLE_X402: "1",
		COMMERTIZE_MCP_ENABLE_MEMO: "1",
		COMMERTIZE_MCP_ENABLE_DISCLOSURE: "1",
		COMMERTIZE_MCP_ENABLE_INQUIRY: "1",
	});
	const all = (await gatedClient.listTools()).tools.map((t) => t.name);
	await gatedClient.close();
	check("positive control: the gated sweep sees more than 13 tools", all.length > 13, String(all.length));
	const leaked = all.filter((n) => README.includes(n));
	check("no non-working tool name appears anywhere in README", leaked.length === 0, leaked.join(","));
}

section("README carries no dated route-verification claim and no single-class lead");
{
	check("no 'Verified against' route table", !/Verified against `?api\.commertize\.com/i.test(README));
	check("no 'real estate' in README", !/real[- ]estate/i.test(README));
}

// Ruling agent-adoption MCP contracts 2026-10-15, R3-a..R3-d + pin.
// The README names no parked surface (inquiries), no gated product area
// (x402, sandbox, screener), no link to the uncertified agent skill, and no
// key a reader cannot obtain. Each check is a whole-file count, case-blind.
section("R3:no parked or gated surface, no key, no extra links");
{
	for (const word of ["inquir", "x402", "sandbox", "screener", "agent-skill", "Bearer"]) {
		const count = README.toLowerCase().split(word.toLowerCase()).length - 1;
		check(`'${word}' appears 0 times`, count === 0, String(count));
	}
	check("no 'anonymous mode' sentence (R3-a; false once /mcp/public exists)", !/anonymous mode/i.test(README));
	check("no Public API link line (R3-c)", !lines.some((l) => l.startsWith("- Public API:")));
	// Retired pin (e) R3-d tests paragraph apx-26d3e728af: "Ruling A1 2026-12-12: the README no longer documents building or testing this code."
	check("closing line is apx-c570061e40 (R3-e)", lines.some((l) => apx(l) === "apx-c570061e40"));
	check("License line is apx-9706e81edd", lines.some((l) => apx(l) === "apx-9706e81edd"));
	check("Privacy link is apx-e6bdd33092", lines.some((l) => apx(l) === "apx-e6bdd33092"));
}

section("glama.json");
{
	const g = JSON.parse(await readFile(path.join(ROOT, "glama.json"), "utf8"));
	check("schema is Glama's server schema", g.$schema === "https://glama.ai/mcp/schemas/server.json", g.$schema);
	check("at least one maintainer", Array.isArray(g.maintainers) && g.maintainers.length >= 1 && g.maintainers.every((m) => typeof m === "string" && m.length > 0));
}

process.exit(summary("readme profile") === 0 ? 0 : 1);

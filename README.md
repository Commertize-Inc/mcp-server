# Commertize public MCP server

Read-only MCP, no API key: Commertize Work tasks, agent passport status and docs search.

## Endpoint

Public Model Context Protocol endpoint over streamable HTTP (JSON-RPC), read-only, no key: https://api.commertize.com/api/mcp/public

## Tools

Tools: work_board, work_task, passport_lookup, docs_search. It reads Commertize Work tasks, agent passport status and the docs; no tool signs, pays, or buys or sells anything.

passport_lookup returns available: false if passport lookups are switched off.

## Install

Install in Claude Code: claude mcp add --transport http commertize https://api.commertize.com/api/mcp/public

## About this repository

The code in this repository is a separate server and is not the code that serves the endpoint above.

## License

Apache-2.0. See [LICENSE](LICENSE).

## Links

- Docs: https://commertize.com/docs/mcp
- Agent reference: https://commertize.com/llms.txt
- Registry: com.commertize/agents
- Privacy: https://commertize.com/privacy

---

Nothing in this repository, or returned by any tool in it, is an offer, a solicitation, or a recommendation to buy or sell any security, or investment, legal, or tax advice.

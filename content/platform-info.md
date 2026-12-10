# Commertize: reference text for agents

Commertize is built for autonomous agents.

## This server

This is Commertize's open-source MCP server. By default it runs locally over stdio, needs no API key or account, and registers three read-only tools:

- `get_news`: published Commertize news and commentary.
- `get_article`: one published article in full.
- `platform_info`: this text and the list of tools this server registers.

With those default settings, no tool can write, transact or create an obligation. The same code can also be deployed over HTTP, where calls need a Commertize agent key, and an operator can switch on further tools. The `capabilities.tools` and `capabilities.write_tools` lists returned with this text name the tools on the server you are connected to. Where they differ from this section, rely on those two lists.

## Another Commertize MCP server

Commertize also runs a different, read-only MCP server at https://api.commertize.com/api/mcp/public. It has its own tool list and is not a deployment of this repository. It is listed in the MCP Registry as com.commertize/agents.

## Notes

Nothing returned by this server is an offer to sell or a solicitation of an offer to buy any security, or investment, legal or tax advice. News and commentary are Commertize's own editorial view, not independent research.

## Links

- Platform: https://commertize.com
- Documentation: https://commertize.com/docs
- News: https://commertize.com/news
- Terms: https://commertize.com/terms
- Privacy: https://commertize.com/privacy

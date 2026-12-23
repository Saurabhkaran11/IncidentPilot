"""The evidence server, exercised the way the agent reaches it: over stdio.

``test_mcp_evidence_tools.py`` calls the tool functions in-process. This
test spawns ``python -m mcp_server.server`` as a real subprocess with a
bound run context and talks to it with a real MCP client, so a dependency
upgrade that breaks the server's wiring (as mcp 2.x did) fails here instead
of at the first live investigation.
"""

from __future__ import annotations

import json
from pathlib import Path

from jsonschema import Draft202012Validator
from mcp import ClientSession, stdio_client

from agent.investigator import _mcp_server_params

CONTRACT_PATH = Path(__file__).resolve().parents[2] / "contracts" / "mcp" / "evidence-tools.json"
TOOLS = {tool["name"]: tool for tool in json.loads(CONTRACT_PATH.read_text())["tools"]}


async def test_server_lists_exactly_the_contract_tools_over_stdio(broken_world):
    async with stdio_client(_mcp_server_params(broken_world.run_context())) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            listed = await session.list_tools()

    assert sorted(t.name for t in listed.tools) == sorted(TOOLS)
    for tool in listed.tools:
        assert tool.inputSchema == TOOLS[tool.name]["inputSchema"]
        assert tool.annotations is not None and tool.annotations.readOnlyHint is True


async def test_a_tool_call_over_stdio_returns_schema_valid_evidence(broken_world):
    async with stdio_client(_mcp_server_params(broken_world.run_context())) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            result = await session.call_tool("get_release_diff", {"incident_id": broken_world.incident_id})

    assert result.isError is not True
    Draft202012Validator(TOOLS["get_release_diff"]["outputSchema"]).validate(result.structuredContent)


async def test_an_out_of_scope_incident_is_refused_over_stdio(broken_world):
    async with stdio_client(_mcp_server_params(broken_world.run_context())) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            result = await session.call_tool("get_incident_context", {"incident_id": "inc_someone_elses"})

    assert "RESOURCE_OUT_OF_SCOPE" in json.dumps(result.model_dump(mode="json"))

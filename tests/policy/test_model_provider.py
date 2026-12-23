"""Provider selection for the real investigator. No network, no credentials."""

import pytest

from agent import investigator
from agent.investigator import InvestigatorError, build_model, resolve_model_id
from packages.domain.enums import AgentMode


def test_nvidia_is_a_declared_agent_mode():
    assert AgentMode("nvidia") is AgentMode.NVIDIA


def test_model_id_defaults_per_provider(monkeypatch):
    monkeypatch.delenv("INCIDENTPILOT_NVIDIA_MODEL_ID", raising=False)
    assert resolve_model_id("nvidia") == investigator.DEFAULT_NVIDIA_MODEL_ID
    assert resolve_model_id("bedrock") == investigator.DEFAULT_MODEL_ID


def test_model_id_can_be_overridden(monkeypatch):
    monkeypatch.setenv("INCIDENTPILOT_NVIDIA_MODEL_ID", "qwen/example")
    assert resolve_model_id("nvidia") == "qwen/example"
    assert resolve_model_id("nvidia", "explicit/model") == "explicit/model"


def test_unknown_provider_is_refused():
    with pytest.raises(InvestigatorError, match="unknown model provider"):
        resolve_model_id("openrouter")


def test_nvidia_without_a_key_fails_before_any_network_call(monkeypatch):
    monkeypatch.delenv("NVIDIA_API_KEY", raising=False)
    with pytest.raises(InvestigatorError, match="NVIDIA_API_KEY"):
        build_model("nvidia", "any/model")


def test_nvidia_model_points_at_the_nvidia_endpoint(monkeypatch):
    pytest.importorskip("openai")
    monkeypatch.setenv("NVIDIA_API_KEY", "nvapi-test-not-real")
    model = build_model("nvidia", "any/model")
    assert model.client_args["base_url"] == investigator.NVIDIA_BASE_URL
    assert model.config["model_id"] == "any/model"

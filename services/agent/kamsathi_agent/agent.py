from google.adk.agents import Agent
from google.adk.models import Gemini
from google.genai import types

from .config import settings
from .prompt import build_instruction
from .tools import ALL_TOOLS

# Back off on rate limits and transient overload instead of failing the worker's turn.
RETRY = types.HttpRetryOptions(attempts=6, initial_delay=3, max_delay=30, exp_base=2, jitter=1,
                               http_status_codes=[429, 500, 503])


def build_agent(model: str | None = None, api_key: str | None = None) -> Agent:
    return Agent(
        name="kamsathi",
        model=Gemini(model=model or settings.live_model, retry_options=RETRY,
                     client_kwargs={"api_key": api_key} if api_key else None),
        description="Multilingual voice companion that turns frontline workers' speech into tracked workplace actions.",
        instruction=build_instruction,
        tools=ALL_TOOLS,
    )


# Live (audio) agent; also discovered by `adk web` / `adk run`.
root_agent = build_agent()

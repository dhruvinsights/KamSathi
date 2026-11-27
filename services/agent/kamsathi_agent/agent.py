from google.adk.agents import Agent

from .config import settings
from .prompt import build_instruction
from .tools import ALL_TOOLS


def build_agent(model: str | None = None) -> Agent:
    return Agent(
        name="kamsathi",
        model=model or settings.live_model,
        description="Multilingual voice companion that turns frontline workers' speech into tracked workplace actions.",
        instruction=build_instruction,
        tools=ALL_TOOLS,
    )


# Live (audio) agent; also discovered by `adk web` / `adk run`.
root_agent = build_agent()

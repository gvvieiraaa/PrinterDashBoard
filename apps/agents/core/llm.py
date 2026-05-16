"""
core/llm.py
-----------
Thin wrapper around the Anthropic SDK.
All agents call this instead of importing anthropic directly,
so you can swap models or add logging in one place.
"""

import anthropic
from config.settings import ANTHROPIC_API_KEY, LLM_MODEL

_client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)


def ask(
    prompt: str,
    system: str = "",
    max_tokens: int = 1024,
) -> str:
    """
    Send a prompt to Claude and return the text response.

    Args:
        prompt:     The user message.
        system:     Optional system prompt to set the agent's role/context.
        max_tokens: Max tokens in the response.

    Returns:
        The assistant's text reply as a plain string.
    """
    messages = [{"role": "user", "content": prompt}]

    kwargs = dict(
        model=LLM_MODEL,
        max_tokens=max_tokens,
        messages=messages,
    )
    if system:
        kwargs["system"] = system

    response = _client.messages.create(**kwargs)
    return response.content[0].text


def ask_json(
    prompt: str,
    system: str = "",
    max_tokens: int = 1024,
) -> str:
    """
    Same as ask() but appends a reminder to respond in pure JSON.
    Parse the result with json.loads().
    """
    json_reminder = "\n\nRespond ONLY with valid JSON. No explanation, no markdown, no code fences."
    return ask(prompt + json_reminder, system=system, max_tokens=max_tokens)

"""
agents/messaging_agent.py
--------------------------
Reads customer questions and reviews, drafts AI replies.

Cost optimization:
  - All pending messages drafted in ONE batched LLM call.
  - No unanswered messages → 0 LLM calls.
  - Shorter system prompt vs original.
"""

import json
from core.base_agent import BaseAgent
from core.llm import ask
from models.product import Platform, CustomerMessage


class MessagingAgent(BaseAgent):
    name = "MessagingAgent"

    SYSTEM = (
        "You are customer service for a small Brazilian 3D printing store. "
        "Products are made from PLA or PETG. Printing takes 1–5 days, shipping via Correios/Jadlog. "
        "Write in Brazilian Portuguese. Be warm, concise, professional. "
        "Never promise exact delivery dates or colors not in the catalog."
    )

    def run(self) -> dict:
        self.log("Checking messages and reviews...")

        pending: list[CustomerMessage] = []
        for platform in [Platform.MERCADOLIVRE, Platform.TIKTOKSHOP, Platform.SHOPEE]:
            msgs = self._fetch_messages(platform)
            pending.extend(m for m in msgs if not m.replied)

        if not pending:
            self.log("No pending messages.")
            return {"drafts": []}

        # One LLM call → all drafts
        drafts = self._draft_batch(pending)

        self.log(f"Done. {len(drafts)} draft(s) generated.")
        return {"drafts": drafts}

    def _fetch_messages(self, platform: Platform) -> list[CustomerMessage]:
        """Stub — replace with real API calls."""
        return []

    def _draft_batch(self, messages: list[CustomerMessage]) -> list[dict]:
        """Single LLM call returns one reply per message."""
        msg_list = "\n".join(
            f"{i+1}. [{'REVIEW ' + str(getattr(m, 'rating', '?')) + '★' if m.is_review else 'QUESTION'}]"
            f" from {m.customer_name or 'customer'}: {m.text}"
            for i, m in enumerate(messages)
        )

        prompt = f"""
Draft a reply for each customer message below.
Return ONLY a JSON array of reply strings, one per message, in the same order. No markdown.

Messages:
{msg_list}
"""
        raw = ask(prompt, system=self.SYSTEM, max_tokens=600)
        try:
            clean = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            replies = json.loads(clean)
            if isinstance(replies, list) and len(replies) == len(messages):
                return [
                    {
                        "platform": m.platform,
                        "message_id": m.message_id,
                        "customer": m.customer_name,
                        "original": m.text,
                        "draft_reply": replies[i],
                        "is_review": m.is_review,
                    }
                    for i, m in enumerate(messages)
                ]
        except Exception:
            self.warn("JSON parse failed on batch reply — returning raw")

        # Fallback: return raw as first draft
        return [{"message_id": m.message_id, "draft_reply": raw, "raw_batch": True} for m in messages]

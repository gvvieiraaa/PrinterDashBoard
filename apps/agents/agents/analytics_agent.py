"""
agents/analytics_agent.py
--------------------------
Aggregates sales data from all platforms and generates a daily insight report.
"""

import json
from datetime import date
from core.base_agent import BaseAgent
from core.llm import ask
from models.product import Platform


class AnalyticsAgent(BaseAgent):
    name = "AnalyticsAgent"

    def run(self) -> dict:
        self.log("Generating analytics report...")

        data = {}
        for platform in [Platform.MERCADOLIVRE, Platform.TIKTOKSHOP, Platform.SHOPEE]:
            data[platform] = self._fetch_stats(platform)

        report = self._generate_report(data)
        self.log("Report generated.")

        # Optionally save to disk
        filename = f"data/report_{date.today().isoformat()}.txt"
        with open(filename, "w") as f:
            f.write(report)
        self.log(f"Saved to {filename}")

        return {"report": report, "file": filename}

    def _fetch_stats(self, platform: Platform) -> dict:
        """
        Stub — replace with real API calls.
        Should return: sales count, revenue, views, conversion rate, top products.
        """
        return {
            "sales_count": 0,
            "revenue_brl": 0.0,
            "views": 0,
            "conversion_rate": 0.0,
            "top_products": [],
        }

    def _generate_report(self, data: dict) -> str:
        summary = json.dumps(
            {str(k): v for k, v in data.items()},
            indent=2,
            ensure_ascii=False
        )
        prompt = f"""
You are a business analyst for a 3D printing store selling on MercadoLivre, TikTok Shop, and Shopee.

Here is today's sales data across platforms:
{summary}

Write a concise daily performance report in Brazilian Portuguese (max 300 words) covering:
1. Overall highlights (total sales, revenue)
2. Best performing platform
3. Any red flags or anomalies
4. 2–3 actionable recommendations for tomorrow
"""
        return ask(prompt, max_tokens=600)

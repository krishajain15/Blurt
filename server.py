import os
from datetime import date

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from tavily import TavilyClient

load_dotenv()
app = FastAPI()
from db import router
app.include_router(router)

# Only these tools can be searched, and only on their makers' own sites.
TOOLS = {
    "ChatGPT": ["openai.com"],
    "Gemini": ["support.google.com", "ai.google.dev"],
    "Claude": ["anthropic.com", "claude.com"],
}
# Only these files are served, so .env stays private.
FILES = {"index.html", "style.css", "app.js", "extras.css", "extras.js", "passport.js", "sync.js"}
cache = {}


@app.get("/api/policy/{tool}")
def policy(tool: str):
    if tool not in TOOLS:
        raise HTTPException(404, "Unknown tool")
    if tool not in cache:
        key = os.getenv("TAVILY_API_KEY")
        if not key:
            raise HTTPException(500, "TAVILY_API_KEY is missing from .env")
        try:
            found = TavilyClient(api_key=key).search(
                f"{tool} consumer privacy: model training on chats and data retention",
                include_domains=TOOLS[tool],
                max_results=4,
            )["results"]
        except Exception as error:
            print(error)
            raise HTTPException(502, "Tavily search failed. See the terminal.")
        cache[tool] = {
            "checked": date.today().isoformat(),
            "sources": [
                {"title": r["title"], "url": r["url"], "excerpt": r["content"][:240]}
                for r in found
            ],
        }
    return cache[tool]


@app.get("/")
@app.get("/{name}")
def static_file(name: str = "index.html"):
    if name not in FILES:
        raise HTTPException(404)
    return FileResponse(os.path.join(os.path.dirname(os.path.abspath(__file__)), name))

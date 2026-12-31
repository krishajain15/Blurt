# Blurt: think before you Blurt

Employees use unapproved AI tools and may paste in passwords, customer details or unreleased work. Blurt helps them check a prompt before sharing it, and shows the security team the risk without showing the prompt.

## Features
- Blurt Check: red and yellow Blurt Lines on risky text, one-click Hush it, and a 0–100 "Is it a Blurt?" score
- Compare Tools: the same prompt scored for different AI tools
- File check: .txt, .log, .env and screenshots
- Blurt Radar: ranked findings, next actions, case status, charts and custom Blurt Rules
- Tool Passport: policy sources from AI providers' own websites

## How it works
1. Detection and masking happen in the browser.
2. When a user copies or sends, a finding is saved without any prompt text.
3. Security reviews findings in Blurt Radar.

## Integrations
- Tavily (integrated): searches providers' official sites for privacy and data-use policies. No prompt text is sent.
- Nebius (planned, not yet connected): will use masked text to find contextual risks, write safer prompts and summarise policies.

## Built with
HTML, CSS, JavaScript, Python, FastAPI, SQLite

## Run it
1. `python -m venv .venv`, then activate it
2. `pip install -r requirements.txt`
3. Create a `.env` file containing `TAVILY_API_KEY=your_key`
4. `python -m uvicorn server:app`
5. Open http://127.0.0.1:8000

## Limitations
This is a prototype for made-up data only. Detection is pattern-based, the score is an estimate, screenshot reading can make mistakes, and Blurt Radar has no login.

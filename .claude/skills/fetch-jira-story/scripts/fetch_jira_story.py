#!/usr/bin/env python3
"""Fetch a Jira issue (user story) via REST API and print it as Markdown.

Credentials (baseUrl, email, token) are read from .vscode/atlassian-api.local.json.
The token is never printed.

Usage: python fetch_jira_story.py BOOK-2 [--config PATH] [--json]
"""
import argparse
import base64
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

FIELDS = ("summary,description,issuetype,status,priority,labels,components,assignee,"
          "reporter,parent,issuelinks,subtasks,fixVersions,created,updated,comment,attachment")


def find_config(explicit):
    if explicit:
        return Path(explicit)
    starts = [Path.cwd(), Path(__file__).resolve()]
    for start in starts:
        for base in [start, *start.parents]:
            p = base / ".vscode" / "atlassian-api.local.json"
            if p.is_file():
                return p
    sys.exit("ERROR: .vscode/atlassian-api.local.json not found (use --config).")


def adf_to_md(node, depth=0):
    """Convert Atlassian Document Format to Markdown (best effort)."""
    if node is None:
        return ""
    if isinstance(node, str):
        return node
    t = node.get("type")
    kids = node.get("content", [])

    def inner():
        return "".join(adf_to_md(k, depth) for k in kids)

    if t == "text":
        s = node.get("text", "")
        for m in node.get("marks", []):
            mt = m.get("type")
            if mt == "strong":
                s = f"**{s}**"
            elif mt == "em":
                s = f"*{s}*"
            elif mt == "code":
                s = f"`{s}`"
            elif mt == "link":
                s = f"[{s}]({m.get('attrs', {}).get('href', '')})"
        return s
    if t == "paragraph":
        return inner() + "\n\n"
    if t == "heading":
        return "#" * (node.get("attrs", {}).get("level", 1) + 2) + " " + inner() + "\n\n"
    if t == "hardBreak":
        return "\n"
    if t == "rule":
        return "---\n\n"
    if t == "codeBlock":
        return "```\n" + inner() + "\n```\n\n"
    if t == "blockquote":
        return "".join("> " + ln + "\n" for ln in inner().strip().splitlines()) + "\n"
    if t in ("bulletList", "orderedList"):
        out = []
        for i, li in enumerate(kids, 1):
            marker = "-" if t == "bulletList" else f"{i}."
            body = adf_to_md(li, depth + 1).strip().replace("\n\n", "\n")
            out.append("  " * depth + f"{marker} {body}")
        return "\n".join(out) + "\n\n"
    if t == "listItem":
        return "".join(adf_to_md(k, depth) for k in kids)
    if t == "table":
        rows = []
        for r in kids:
            cells = [adf_to_md(c).strip().replace("\n", " ") for c in r.get("content", [])]
            rows.append("| " + " | ".join(cells) + " |")
        if rows:
            ncol = rows[0].count("|") - 1
            rows.insert(1, "|" + " --- |" * ncol)
        return "\n".join(rows) + "\n\n"
    if t == "mention":
        return "@" + node.get("attrs", {}).get("text", "").lstrip("@")
    return inner()


def request(base, auth, path):
    req = urllib.request.Request(base.rstrip("/") + path, headers={
        "Authorization": "Basic " + auth, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"ERROR: Jira returned HTTP {e.code} for {path}: "
                 f"{e.read().decode(errors='replace')[:300]}")
    except urllib.error.URLError as e:
        sys.exit(f"ERROR: cannot reach Jira: {e.reason}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("key", help="Issue key, e.g. BOOK-2")
    ap.add_argument("--config")
    ap.add_argument("--json", action="store_true", help="Print raw JSON instead of Markdown")
    a = ap.parse_args()

    cfg = json.loads(find_config(a.config).read_text(encoding="utf-8"))["jira"]
    auth = base64.b64encode(f"{cfg['email']}:{cfg['token']}".encode()).decode()
    d = request(cfg["baseUrl"], auth, f"/rest/api/3/issue/{a.key}?fields={FIELDS}")
    if a.json:
        print(json.dumps(d, indent=2))
        return

    f = d["fields"]

    def name(x):
        x = x or {}
        return x.get("displayName") or x.get("name") or "-"

    print(f"# {d['key']}: {f.get('summary')}\n")
    print(f"- **Type:** {name(f.get('issuetype'))}")
    print(f"- **Status:** {name(f.get('status'))}")
    print(f"- **Priority:** {name(f.get('priority'))}")
    print(f"- **Reporter:** {name(f.get('reporter'))}  |  **Assignee:** {name(f.get('assignee'))}")
    print(f"- **Labels:** {', '.join(f.get('labels') or []) or '-'}")
    print(f"- **Components:** {', '.join(c['name'] for c in f.get('components') or []) or '-'}")
    if f.get("parent"):
        print(f"- **Parent:** {f['parent']['key']} - {f['parent']['fields']['summary']}")
    print(f"- **URL:** {cfg['baseUrl'].rstrip('/')}/browse/{d['key']}\n")
    print("## Description\n")
    print((adf_to_md(f.get("description")).strip() or "_(empty)_") + "\n")
    links = f.get("issuelinks") or []
    if links:
        print("## Linked issues\n")
        for link in links:
            o = link.get("outwardIssue") or link.get("inwardIssue")
            rel = link["type"]["outward"] if "outwardIssue" in link else link["type"]["inward"]
            print(f"- {rel}: {o['key']} - {o['fields']['summary']}")
        print()
    subs = f.get("subtasks") or []
    if subs:
        print("## Subtasks\n")
        for s in subs:
            print(f"- {s['key']} - {s['fields']['summary']}")
        print()
    cs = (f.get("comment") or {}).get("comments", [])
    if cs:
        print("## Comments\n")
        for c in cs:
            print(f"- **{name(c.get('author'))}** ({c['created'][:10]}): "
                  f"{adf_to_md(c['body']).strip()}")
        print()
    atts = f.get("attachment") or []
    if atts:
        print("## Attachments\n")
        for t in atts:
            print(f"- {t['filename']} ({t['mimeType']})")


if __name__ == "__main__":
    main()

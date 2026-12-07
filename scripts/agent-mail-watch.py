#!/usr/bin/env python3
"""Exit on the first successful poll with an untriaged RedHarbor message ID."""

import argparse
import json
from pathlib import Path
import subprocess
import sys
import time


POLL_SECONDS = 75
FETCH_LIMIT = 20
FETCH_TIMEOUT_SECONDS = 90
PROJECT_KEY = str(Path(__file__).resolve().parents[1])
AGENT_NAME = "RedHarbor"


def message_ids(values):
    if not isinstance(values, list) or any(type(value) is not int or value < 1 for value in values):
        raise ValueError("Expected a list of positive message IDs")
    return set(values)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("startup", type=Path, help="Installed start-pilot-session.py path")
    parser.add_argument("baseline", type=Path, help="Private JSON list of triaged message IDs")
    args = parser.parse_args()

    try:
        seen = message_ids(json.loads(args.baseline.read_text(encoding="utf-8")))
    except (OSError, ValueError):
        sys.exit("Cannot read the Agent Mail baseline")

    reported_failure = False
    while True:
        time.sleep(POLL_SECONDS)
        try:
            result = subprocess.run(
                [sys.executable, "-B", str(args.startup), "--limit", str(FETCH_LIMIT)],
                capture_output=True, text=True, check=True, timeout=FETCH_TIMEOUT_SECONDS,
            )
            payload = json.loads(result.stdout)
            if (payload["project_key"], payload["agent_name"]) != (PROJECT_KEY, AGENT_NAME):
                sys.exit("Agent Mail startup resolved a different project or pilot identity")
            inbox = payload["inbox"]
            if not isinstance(inbox, list) or len(inbox) > FETCH_LIMIT:
                raise ValueError("Expected a bounded inbox list")
            new_ids = message_ids([message["id"] for message in inbox]) - seen
        except (OSError, subprocess.SubprocessError, KeyError, TypeError, ValueError):
            if not reported_failure:
                print("Agent Mail poll failed; retrying after the next interval", file=sys.stderr, flush=True)
                reported_failure = True
            continue
        if new_ids:
            print("MAIL new IDs:", *sorted(new_ids), flush=True)
            return


if __name__ == "__main__":
    main()

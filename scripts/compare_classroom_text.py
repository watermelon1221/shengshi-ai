"""Replay public classroom prompts without history, or inspect the recorded run.

python scripts/compare_classroom_text.py service --case attention
python scripts/compare_classroom_text.py gguf
python scripts/compare_classroom_text.py history

Fill each review after reading the answer. No grading model is used.
"""
import argparse
import http.client
import json
import platform
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import llm

EVIDENCE = ROOT / "docs/evidence/http.json"
CASES = ("notice", "math", "attention", "attention-repeat-1", "attention-repeat-2",
         "attention-repeat-3")
# Match app.labs.chat without importing the vision dependencies of app.labs.
SYSTEM = "你是省实 AI 网站中的中文聊天助手。语气自然友善，回答简洁，参考当前对话的上下文，不编造自己能联网或执行现实操作。"
GENERATION = {"temperature": 0.7, "max_tokens": 180}
EXPECTED = {
    "notice": "只给周四、15:30、A203，不混入旧安排或报名截止时间。",
    "math": "3×12−8=28，按题意只输出数字 28。",
    "attention": "0.2×2+0.3×4+0.5×10=6.6。解释为 V 的加权和，权重之和为 1。按题意不超过 80 字。",
}


def service_reply(prompt, model, port):
    body = {
        "model": model, "stream": False, "reasoning_effort": "none", "top_p": 0.9,
        "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
        **GENERATION,
    }
    # Direct loopback connection. Do not use environment proxies or follow redirects.
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=120)
    try:
        conn.request("POST", "/v1/chat/completions", json.dumps(body).encode(),
                     {"Content-Type": "application/json"})
        with conn.getresponse() as response:
            if response.status != 200:
                raise RuntimeError(f"Local service returned HTTP {response.status}")
            data = json.load(response)
    finally:
        conn.close()
    choice = data["choices"][0]
    actual, answer = data["model"], choice["message"]["content"]
    if not (isinstance(actual, str) and actual.strip() and isinstance(answer, str) and answer.strip()):
        raise ValueError("Missing model name or answer")
    return {"model": actual, "answer": answer, "finish_reason": choice["finish_reason"]}


def gguf_reply(prompt):
    answer = llm.generate(prompt, system=SYSTEM, history=[], **GENERATION)
    if not answer:
        raise RuntimeError("GGUF produced no answer. Check the original model and llama-cpp-python.")
    return {"model": llm.MODEL_LABEL, "answer": answer}


def compare(backend, case=None, *, model="qwen-local:latest", port=11434):
    evidence = json.loads(EVIDENCE.read_text(encoding="utf-8"))
    samples = {row["case"]: row for row in evidence if row["task"] == "chat"}
    if len({samples[name]["input"] for name in CASES[2:]}) != 1:
        raise ValueError("Expected four identical attention prompts")
    rows = []
    for name in [case] if case else CASES:
        recorded = samples[name]
        prompt = recorded["input"]
        if backend == "history":
            if recorded["http"] != 200 or recorded["response"]["fallback"] is not False:
                raise ValueError(f"{name} is not an original model response")
            reply, sec = recorded["response"], recorded["sec"]
        else:
            start = time.perf_counter()
            reply = service_reply(prompt, model, port) if backend == "service" else gguf_reply(prompt)
            sec = round(time.perf_counter() - start, 3)
        rows.append({"case": name, "input": prompt, "response": reply, "sec": sec,
                     "expected": EXPECTED[name.split("-")[0]],
                     "review": {"correct": None, "follows_instructions": None, "note": ""}})
    report = {"backend": backend, "rows": rows}
    if backend == "history":
        report["source"] = "docs/evidence/http.json"
    else:
        report["environment"] = {"system": platform.system(), "machine": platform.machine(),
                                 "python": platform.python_version()}
        report["settings"] = {"system": SYSTEM, "history": [], "top_p": 0.9, **GENERATION}
        if backend == "service":
            report["settings"].update(port=port, requested_model=model, reasoning_effort="none")
        else:
            report["settings"].update(file=llm.MODEL_NAME, repeat_penalty=1.08, n_ctx=2048)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("backend", choices=("gguf", "service", "history"))
    parser.add_argument("--case", choices=CASES, help="Run just one case (default: all six)")
    parser.add_argument("--model", default="qwen-local:latest", help="Already installed local service model")
    parser.add_argument("--port", type=int, default=11434, help="Loopback port for /v1/chat/completions")
    parser.add_argument("--gguf-path", type=Path, help="Optional alternate location of the original GGUF")
    parser.add_argument("--output", type=Path, help="New JSON file, defaults to .local/")
    args = parser.parse_args()
    if args.gguf_path:
        if args.backend != "gguf" or args.gguf_path.name != llm.MODEL_NAME:
            parser.error(f"--gguf-path must point to {llm.MODEL_NAME} for the gguf backend")
        llm.MODEL_PATH = args.gguf_path.resolve()
    if not 1 <= args.port <= 65535:
        parser.error("Invalid loopback port")
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    output = args.output or ROOT / ".local" / f"classroom-{args.backend}-{stamp}.json"
    if output.exists():
        parser.error("Choose a new file to avoid overwriting a previous review")
    try:
        report = compare(args.backend, args.case, model=args.model, port=args.port)
        output.parent.mkdir(exist_ok=True, parents=True)
        with output.open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
    except (OSError, http.client.HTTPException, ValueError, KeyError, IndexError, TypeError, RuntimeError) as exc:
        parser.error(str(exc))
    print(f"{len(report['rows'])} cases. Check the answers and fill review fields in {output}.")


if __name__ == "__main__":
    main()

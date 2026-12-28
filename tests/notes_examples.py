"""Run the published starter cells in lesson order, with a fresh namespace per lesson.

Uses local CPython, independent of the optional browser Pyodide bundle.
"""
import contextlib
import io
import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
os.environ["MPLBACKEND"] = "Agg"
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"


def main():
    import matplotlib.pyplot as plt
    # The browser worker flushes plots after each cell.
    def show(*args, **kwargs):
        for number in plt.get_fignums():
            plt.figure(number).canvas.draw()
        plt.close("all")

    plt.show = show
    catalog = json.loads(subprocess.check_output(["node", "-e", """
        const files = require('node:fs').readdirSync('static').filter(name =>
          /^(ml|nn|rl)-.+-content[.]js$/.test(name));
        process.stdout.write(JSON.stringify(files.map(file => {
          const {cells, number} = require('./static/' + file);
          // Reproduce the classroom data injected by the last three RL labs.
          let validation;
          if (file === 'rl-evaluate-content.js') {
            const lab = require('./static/rl-evaluate-core');
            const state = lab.initial();
            for (let i = 0; i < 3; i++) {
              lab.start(state);
              while (state.active) lab.advance(state);
            }
            validation = lab.pythonData(state, 20);
          } else if (['rl-traffic-content.js', 'rl-project-content.js'].includes(file)) {
            const lab = require('./static/' + file.replace('-content', '-core'));
            const state = lab.initialStudy();
            while (state.trainer.completed < state.trainer.total) lab.episode(state.trainer);
            state.validation = lab.validate(state.trainer);
            validation = lab.pythonData(state);
          }
          return {file, cells, number, validation};
        })));
    """], cwd=ROOT))
    for prefix in ("ml-", "nn-", "rl-"):
        numbers = sorted(int(c["number"]) for c in catalog if c["file"].startswith(prefix))
        if numbers != list(range(1, 21)):
            raise ValueError(f"Missing or duplicate lessons for {prefix}: {numbers}")

    count = 0
    for lesson in catalog:
        name = lesson["file"]
        scope = {"__name__": "__main__"}
        if "validation" in lesson:
            scope["__course_validation_json"] = json.dumps(lesson["validation"])
        done = set()
        if not lesson["cells"]:
            raise ValueError(f"{name} has no example cells")
        for cell in lesson["cells"]:
            key = cell["id"]
            if key in done or not done.issuperset(cell.get("requires", [])):
                raise ValueError(f"{name}: invalid cell order at {key}")
            with contextlib.redirect_stdout(io.StringIO()):
                exec(compile(cell["code"], f"{name}:{key}", "exec"), scope)
                show()
            done.add(key)
            count += 1
    print(f"OK: {len(catalog)} lessons, {count} starter code cells")


if __name__ == "__main__":
    main()

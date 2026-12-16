---
name: pages-deploy-flake
description: A red CI run with every test green is usually GitHub's Pages deploy losing sight of the artifact it just uploaded; the workflow retries it, and a run has shown the retry working
metadata:
  type: project
---

The `deploy` job in `.github/workflows/ci.yml` fails now and then with nothing wrong in the code. GitHub doesn't always list an artifact for a moment after it's uploaded, so `actions/deploy-pages` finds no site: "No artifacts named "github-pages" were found". It is the action's open issue 451.

Measured on 2026-12-15 over the 82 runs on `main` to that day: the deploy job ended failed in 10. Eight were this error, one was "Multiple artifacts named github-pages", from a run started again that uploaded a second artifact under the same name, and one was "Deployment failed, try again later". One more run that day hit it and passed when its failed job was run again.

On 2026-12-15 the user asked for a way round it. The workflow now tries the deploy up to three times, 10 s and then 30 s apart, and names the artifact for the run's attempt so a run started again can't find two. Both are my design.

**Why:** the user reads a red run as broken code, and the site doesn't update till someone runs it again.

**How to apply:**

- When CI is red, read which job failed before looking at the code. If only `deploy` failed and the error is about artifacts, the tests passed and the fix is to run the failed job again.
- The retry has rescued two runs: 49562991588, for `53d5347`, and 49587654551, for `754e849`, both on 2026-12-15. In the first, the first try found no artifact 0.8 s after the upload was finalized, and the second, 10 s later, found it and deployed. Neither needed the 30 s third try, so 10 s isn't proven always to be enough; the third is there for that.
- A first try that fails and a second that passes leaves a red annotation on a green run. That is expected.
- If GitHub closes issue 451 with a fix, the three tries can go back to one step.

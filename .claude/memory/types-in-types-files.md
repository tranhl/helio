---
name: types-in-types-files
description: Types and interfaces live in a .types.ts file beside the code, not in the .ts or .svelte file that uses them
metadata:
  type: feedback
---

Types and interfaces go in a `.types.ts` file beside the code (`drills.types.ts`, `dropdown.types.ts`), not in the `.ts` file that uses them. A component's own `Props` interface stays in its script, as the components already do.

**Why:** the user's rule for this codebase, December 2026.

**How to apply:** a new shape goes in the module's `.types.ts`, making the file if there is none, and is brought in with `import type`.

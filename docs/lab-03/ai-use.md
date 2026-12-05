# Lab 3 — AI Use and Reflection

**LLM / Agents Used:** AI Specification Agent & AI Coding Agent (Antigravity / Gemini & Claude-class coding agents)

## Selected Key Prompts (6)

| # | Theme | Prompt (Summarised) | What I Did With the Result |
|---|---|---|---|
| 1 | Lab 3 Scoping & Global Plan | *"A présent, voici le Lab 3. Pourrais-tu commencer par bien résumer le but de ce lab, réunir les out of scope, et définir un plan global d'exécution ?"* | Used the summary and out-of-scope list to keep Sprint 3 strictly focused on authentication, RBAC, IT Staff workflow, and minimalist admin user management without scope creep. |
| 2 | User Model Design & GitHub Issues | *"Entame un dialogue de Do et Don't sur le modèle User. Place-toi en tant qu'expert et analyse en étant exhaustif. Finalement, prends toi-même la décision. Après avoir détaillé ceci, je veux que tu décomposes le lab en issues GitHub."* | Evaluated schema trade-offs (single role enum, `isActive`, `mustChangePassword`, no plaintext passwords, no profile bloat) and created GitHub Issues #27–#34 before starting implementation. |
| 3 | Specification-Driven Workflow | *"C'est parti pour les documents de spécification. Cette fois-ci, tu seras mon agent pour tout le lab. Gardons le même workflow qui me semble plus efficace en terme de rapidité et utilisation de tokens."* | Produced `specification.md`, `api-spec.md`, `ui-spec.md`, and `tests.md` in `docs/lab-03/` upfront so every subsequent implementation PR followed a single source of truth. |
| 4 | Issue-by-Issue Implementation | *"Parfait, la spécification étant bouclée, passons à l'issue [N]."* | Executed each GitHub Issue sequentially on dedicated feature branches (`feature/2-...` through `feature/9-...`), verifying tests before opening PRs for peer review. |
| 5 | Terminal Error Diagnosis | *"Voici ma sortie de terminal. Essaye de déterminer d'où vient cette erreur, puis détermine la cause de la mauvaise implémentation."* | Diagnosed failing API/E2E assertions by tracing the exact stack trace and server response back to the specification rather than patching symptoms blindly. |
| 6 | Final Verification & Report Generation | *"Normalement tout a déjà été implémenté, pourrais-tu m'aider en générant le rapport ? Complétons d'abord les éléments manquants."* | Verified missing artifacts (`docs/lab-03` merge, `reviewer.md`, `ai-use.md`, PostgreSQL test run, E2E suite, and merge to `main`) and compiled the final submission PDF. |

## My Reflection

Working with both a **specification agent** and a **coding agent** reinforced how much upfront clarity saves time later: locking down the `User` model Do's/Don'ts, the RBAC rules, and the status transition matrix in `docs/lab-03/` before writing code prevented rework across the backend, frontend, and E2E suites. When terminal errors occurred during implementation, pasting the exact terminal output and asking the agent to identify the root cause of the bad implementation — rather than just asking for a quick fix — kept the codebase aligned with the Sprint 3 contract. At the same time, I had to verify repository state myself (such as noticing that `docs/lab-03` was still on its specification branch and that `requester-selection.api.test.ts` from Lab 2 was obsolete once `/api/requesters` was removed) rather than assuming everything was already merged and green.

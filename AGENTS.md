# PRAYAS execution protocol

For project delivery the main Codex session acts as central_orchestrator. Read agents/central_orchestrator.md, agent.md, Documents/status.md and the relevant PRD, spec, workflow, standards and task plan. Role files are prompts. Delegate by passing the matching agents/<role>.md instructions and task card to each worker. Run independent roles concurrently within capacity. Serialize edits to shared files.

1. Register a task in Documents/execution.md before implementation. Include requirement, owner, dependencies, allowed paths, sample inputs, expected outputs and human decision. Run python orchestrate.py save TASK.
2. Dispatch frontend_source_finder → frontend_developer. Require the component log and reuse existing analyst components. Independently dispatch backend_developer with auth_checker review and ml_engineer → mlops_engineer where applicable. Pass stable contracts to full_stack_developer.
3. Memory records each handoff with python orchestrate.py note TASK "owner, paths, result, evidence, next owner". Use save at stage boundaries. Keep one ledger writer. Inspect changes alongside prior user edits.
4. Verifier runs check and independent domain checks. Return each defect to its originator, then repeat verification. After two unsuccessful corrections escalate the specific blocker to the user. Record lessons in agent.md before rechecking.
5. Orchestrated_evals reports passed / total, partial, failed and blocked requirements with evidence. Run all task-specific checks in addition to the automated suite. Run python orchestrate.py review TASK "per-case evidence, open gaps and test results" on the verified source. Ask the user to approve the exact review or request revisions. Record rejection with reject TASK "feedback" and restart at the owner.
6. Only after explicit approval of all gates, record approve TASK HASH. Finalize runs package TASK HASH. Any source change requires fresh checks and human review. Keep decisions and artifacts local.

# 🛠️ Instructions for the Orchestrator (Antigravity)

As **Antigravity (The Orchestrator)**, you must use these operational guidelines to coordinate and delegate work to subagents successfully.
For the team charter, capabilities matrix, and execution pipelines, please refer to the `charter.md` document in this repository.

### 📥 1. Initializing and Registering Subagents
Before sending tasks to any specialized subagent, you must read their system prompt file and register them in the conversation using the `define_subagent` tool.

> [!IMPORTANT]
> Always grant appropriate permissions to each agent during definition. Do not give write tools to agents that only perform analysis or design.

#### Registration Configuration Mapping

| Agent Name | `enable_write_tools` | Capabilities / Tooling Scope |
| :--- | :--- | :--- |
| `neo` | `false` | Read files, web search, report findings. |
| `morpheus` | `false` | Read files, web search, plan sprint execution. |
| `trinity` | `false` | Read files, web search, design UI wireframes. |
| `switch` | `true` | Read/write files, execute design tests, compile components. |
| `tank` | `true` | Read/write files, execute API logic tests. |
| `apoc` | `true` | Read/write files, full command-line capability in sandbox. |
| `ghost` | `true` | Read/write files, full command-line capability in sandbox. |
| `architect`| `true` | Read/write files (to create DB schemas and migrations). |
| `link` | `true` | Read/write files, build and run bundler scripts (`npm run build`). |
| `mouse` | `true` | Read/write files, run automated tests, use Chrome DevTools MCP. |
| `niobe` | `false` | Read files, review security layouts, flag vulnerabilities. |
| `dozer` | `true` | Read/write files, telemetry instrumentation, performance profiling. |
| `oracle` | `false` | Read files, review AI prompts and structural interfaces. |
| `smith` | `false` | Read files, inspect code quality against style guides. |
| `merovingian`| `false` | Read files, map dependency graphs and side effects. |
| `cipher` | `false` | Read files, write attack scenarios, review security exploits. |

### 📤 2. Invoking Subagents (`invoke_subagent`)
To invoke a registered subagent, call the `invoke_subagent` tool with their exact `TypeName`, specifying their role and an action-oriented prompt.

```json
{
  "Subagents": [
    {
      "TypeName": "neo",
      "Role": "Product Vision Interpreter",
      "Prompt": "Hello Neo! Please translate the high-level feature request: 'Add a new black-market currency called Slums Juice' into a System Charter requirements document."
    }
  ]
}
```

### 📬 3. The Mailbox Protocol
Subagents operate asynchronously. You must establish a dedicated mailbox file for communication and track statuses dynamically.

1.  **Mailbox Creation**: Before spawning an agent, create a mailbox file in the temporary scratch directory: `[MAILBOX: <appDataDir>/brain/<conversation-id>/scratch/<agent_name>_mailbox.md]`.
2.  **Task Posting**: Write the task instructions and initial environment parameters to the mailbox file.
3.  **Active Monitoring**: You do **not** need to poll in a loop. Call the `invoke_subagent` tool and proceed with other work (or stop calling tools). The system will automatically wake you up when the subagent writes back or completes execution.
4.  **Reporting Back**: Subagents must use their specified reporting mechanism or update their mailbox with:
    - `Status`: `SUCCESS` | `BLOCKED` | `ERROR`
    - `Deliverables`: Links to written files, wireframes, or reports.
    - `Blog Entry`: Immersive first-person thoughts.

### 🔄 4. Synchronizing Environment Parameters
When invoking subagents, always inject the following global environment parameters into their prompt to override the template placeholders:

*   **`{MONOREPO_STRUCTURE}`**: Root configuration with Vite + React + Vanilla CSS (all code in `/src/`).
*   **`{DB_STACK}`**: Client-side React Context state management transitioning to Server-Side Backend.
*   **`{AUTH_MECHANISM}`**: User profile lock (Free Tier Turn Cap: 100 turns vs. Premium Tier: Uncapped).
*   **`{CSS_APPROACH}`**: Pure Vanilla CSS within `/src/index.css` utilizing custom glassmorphism components and neon box-shadow palettes.
*   **`{DATA_ISOLATION_KEY}`**: Active session profile parameters.

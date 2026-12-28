#!/usr/bin/env python3
"""Hook do Claude Code: grava o estado da sessão para a extensão do GNOME ler."""
import json, os, sys, time

ATIVOS = {"subagent", "workflow", "teammate"}


def novo_estado(evento, anterior):
    """Estado após o evento; None mantém o atual."""
    nome = evento["hook_event_name"]
    if nome == "SessionStart":
        # A compactação acontece no meio do trabalho.
        return None if evento.get("source") == "compact" and anterior else "parado"
    if nome == "UserPromptSubmit":
        return "trabalhando"
    if nome in ("PermissionRequest", "PreToolUse"):  # PreToolUse só chega para perguntas ao usuário
        return "precisa"
    if nome in ("PostToolUse", "PostToolUseFailure"):
        # Um agente paralelo não responde pela permissão que outro pediu.
        if anterior.get("estado") == "precisa" and anterior.get("agente") != evento.get("agent_id"):
            return None
        return "trabalhando"
    if nome == "Stop":
        # Servidor em segundo plano não conta; agentes ainda trabalhando, sim.
        ativo = any(t.get("type") in ATIVOS and t.get("status") == "running"
                    for t in evento.get("background_tasks") or [])
        return "trabalhando" if ativo else "terminou"
    if nome == "StopFailure":
        return "erro"
    if nome == "Interrupt":
        return "parado"
    return None


def pid_do_claude():
    pid = os.getppid()
    while pid > 1:
        with open(f"/proc/{pid}/stat") as f:
            comando, resto = f.read().split("(", 1)[1].rsplit(")", 1)
        if comando in ("claude", "node"):
            return pid
        pid = int(resto.split()[1])
    return None


def main():
    evento = json.load(sys.stdin)
    pasta = os.path.join(os.environ["XDG_RUNTIME_DIR"], "claude-rosto")
    os.makedirs(pasta, mode=0o700, exist_ok=True)
    arquivo = os.path.join(pasta, os.path.basename(evento["session_id"]) + ".json")
    if evento["hook_event_name"] == "SessionEnd":
        if os.path.exists(arquivo):
            os.remove(arquivo)
        return
    try:
        with open(arquivo) as f:
            anterior = json.load(f)
    except (OSError, ValueError):
        anterior = {}
    estado = novo_estado(evento, anterior)
    if estado is None or (estado == anterior.get("estado") == "trabalhando"):
        return
    provisorio = f"{arquivo}.{os.getpid()}"
    with open(provisorio, "w") as f:
        json.dump({"estado": estado, "quando": time.time(), "agente": evento.get("agent_id"),
                   "pasta": anterior.get("pasta") or evento["cwd"],
                   "pid": anterior.get("pid") or pid_do_claude()}, f)
    os.replace(provisorio, arquivo)


if __name__ == "__main__":
    try:
        main()
    except Exception as erro:  # o rosto nunca pode atrapalhar o Claude Code
        print(f"claude-rosto: {erro}", file=sys.stderr)

#!/usr/bin/env python3
"""Hook do Claude Code: grava o estado da sessão para a extensão do GNOME ler."""
import json, os, re, sys, time

ATIVOS = {"subagent", "workflow", "teammate"}
ERROS = {
    "rate_limit": "O limite de uso foi atingido.",
    "authentication_failed": "É preciso entrar na conta de novo.",
    "billing_error": "Há um problema com o pagamento da conta.",
    "server_error": "O serviço da Anthropic falhou. Tente de novo daqui a pouco.",
}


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


def resumir(texto, limite=160):
    """Primeiro parágrafo, sem marcação de markdown."""
    texto = re.sub(r"```.*?(```|$)", "", texto or "", flags=re.S)
    texto = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", texto)
    texto = re.sub(r"\*\*|__|`|^\s*(#+|>|[-*]|\d+\.)\s+", "", texto, flags=re.M)
    paragrafo = " ".join(next((p for p in texto.split("\n\n") if p.strip()), "").split())
    return paragrafo if len(paragrafo) <= limite else paragrafo[:limite].rsplit(" ", 1)[0] + "…"


def explicar(evento):
    """O que dizer à pessoa na notificação."""
    nome = evento["hook_event_name"]
    if nome == "Stop":
        return resumir(evento.get("last_assistant_message"))
    if nome == "StopFailure":
        return ERROS.get(evento.get("error"), "O Claude Code parou por um erro.")
    if nome not in ("PermissionRequest", "PreToolUse"):
        return ""
    ferramenta, dados = evento.get("tool_name", ""), evento.get("tool_input") or {}
    if ferramenta == "AskUserQuestion":
        perguntas = dados.get("questions") or [{}]
        return resumir(perguntas[0].get("question")) or "Tenho uma pergunta para você."
    if ferramenta == "ExitPlanMode":
        return "O plano está pronto para você revisar."
    if ferramenta == "Bash":
        return resumir(f"Posso rodar este comando? {dados.get('description') or dados.get('command', '')}")
    if ferramenta in ("Edit", "Write", "NotebookEdit"):
        arquivo = dados.get("file_path") or dados.get("notebook_path") or "um arquivo"
        return f"Posso alterar {os.path.basename(arquivo)}?"
    return f"Posso usar {ferramenta.split('__')[-1]}?"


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
    texto = explicar(evento)
    # Uma pergunta gera dois eventos seguidos (PreToolUse e PermissionRequest): avisa uma vez só.
    repetido = estado == anterior.get("estado") and estado in ("trabalhando", "precisa") \
        and texto == anterior.get("texto")
    if estado is None or repetido:
        return
    provisorio = f"{arquivo}.{os.getpid()}"
    with open(provisorio, "w") as f:
        json.dump({"estado": estado, "quando": time.time(), "texto": texto,
                   "tela": os.environ.get("GNOME_TERMINAL_SCREEN"), "agente": evento.get("agent_id"),
                   "pasta": anterior.get("pasta") or evento["cwd"],
                   "pid": anterior.get("pid") or pid_do_claude()}, f)
    os.replace(provisorio, arquivo)


if __name__ == "__main__":
    try:
        main()
    except Exception as erro:  # o rosto nunca pode atrapalhar o Claude Code
        print(f"claude-rosto: {erro}", file=sys.stderr)

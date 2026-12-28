#!/usr/bin/env python3
"""Instala (ou, com --remover, desinstala) a extensão e os hooks do Claude Code."""
import json, os, shutil, subprocess, sys, time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
UUID = "claude-rosto@local"
DESTINO = Path.home() / ".local/share/gnome-shell/extensions" / UUID
CONFIG = Path.home() / ".claude/settings.json"
EVENTOS = {"SessionStart": None, "UserPromptSubmit": None, "PermissionRequest": None,
           "PreToolUse": "AskUserQuestion|ExitPlanMode", "PostToolUse": None,
           "PostToolUseFailure": None, "Stop": None, "StopFailure": None,
           "Interrupt": None, "SessionEnd": None}
# "|| true": sem o arquivo, o python sairia com 2, que o Claude Code entende como bloqueio.
COMANDO = f"python3 '{AQUI}/avisar.py' 2>/dev/null || true"


def ajustar(config, instalar):
    hooks = config.get("hooks", {})
    for evento, filtro in EVENTOS.items():
        grupos = [g for g in hooks.get(evento, [])
                  if not any(h.get("command") == COMANDO for h in g.get("hooks", []))]
        if instalar:
            grupo = {"hooks": [{"type": "command", "command": COMANDO, "timeout": 5}]}
            grupos.append({"matcher": filtro, **grupo} if filtro else grupo)
        hooks[evento] = grupos
    config["hooks"] = {e: g for e, g in hooks.items() if g}
    if not config["hooks"]:
        del config["hooks"]
    return config


def lista_de_extensoes(instalar):
    chave = ["org.gnome.shell", "enabled-extensions"]
    texto = subprocess.check_output(["gsettings", "get", *chave], text=True).strip().removeprefix("@as ")
    atuais = [e for e in json.loads(texto.replace("'", '"')) if e != UUID]
    subprocess.run(["gsettings", "set", *chave, str(atuais + [UUID] * instalar)], check=True)


def main():
    instalar = "--remover" not in sys.argv
    config = ajustar(json.loads(CONFIG.read_text()), instalar)
    shutil.copy2(CONFIG, f"{CONFIG}.antes-do-rosto-{int(time.time())}")
    CONFIG.write_text(json.dumps(config, indent=2, ensure_ascii=False) + "\n")
    if DESTINO.is_symlink():
        DESTINO.unlink()
    if instalar:
        DESTINO.parent.mkdir(parents=True, exist_ok=True)
        DESTINO.symlink_to(AQUI / "extensao")
    lista_de_extensoes(instalar)
    print("Pronto. Saia da sessão do Ubuntu e entre de novo.")


if __name__ == "__main__":
    main()

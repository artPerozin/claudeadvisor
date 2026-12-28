import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {COLUNAS, CORES, LINHAS, desenharBolinha, desenharCaranguejo} from './caranguejo.js';
import {TEXTOS, deveAvisar, humorDaSessao, humorGeral, naoVista} from './estado.js';

const agoraEmSegundos = () => Date.now() / 1000;

// Fica no módulo para sobreviver ao bloqueio de tela, que recria o indicador.
let vistoEm = agoraEmSegundos();

const Caranguejo = GObject.registerClass(
class Caranguejo extends St.DrawingArea {
    _init(pixel) {
        super._init({width: COLUNAS * pixel, height: LINHAS * pixel, y_align: Clutter.ActorAlign.CENTER});
        this._humor = 'parado';
        this._bolinhas = {};
        this._piscando = false;
        this._passo = 0;
        this._timer = 0;
        this.connect('destroy', () => this._parar());
        this.connect('notify::mapped', () => this._agendar());
    }

    /** bolinhas {embaixo, emCima}: cores, ou null */
    mostrar(humor, bolinhas) {
        this._bolinhas = bolinhas;
        this.queue_repaint();
        if (humor === this._humor)
            return;
        this._humor = humor;
        this._piscando = false;
        this._agendar();
    }

    _parar() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
    }

    // Só acorda o processador quando há o que animar.
    _agendar() {
        this._parar();
        if (!this.mapped || !St.Settings.get().enable_animations)
            return;
        const andando = this._humor === 'trabalhando';
        this._timer = GLib.timeout_add(GLib.PRIORITY_LOW, andando ? 250 : this._piscando ? 150 : 4000, () => {
            this._timer = 0;
            this._passo++;
            this._piscando = !andando && !this._piscando;
            this.queue_repaint();
            this._agendar();
            return GLib.SOURCE_REMOVE;
        });
    }

    vfunc_repaint() {
        const cr = this.get_context();
        const [w, h] = this.get_surface_size();
        desenharCaranguejo(cr, w, h, this._humor, this._passo, this._piscando);
        const {embaixo, emCima} = this._bolinhas;
        if (embaixo)
            desenharBolinha(cr, w, h, embaixo);
        if (emCima)
            desenharBolinha(cr, w, h, emCima, true);
        cr.$dispose();
    }
});

const Indicador = GObject.registerClass(
class Indicador extends PanelMenu.Button {
    _init(extensao) {
        super._init(0.5, 'Claude');
        this._extensao = extensao;
        this._sessoes = new Map();
        this._avisos = new Map();

        this._caranguejo = new Caranguejo(2);
        this.add_child(this._caranguejo);

        const secao = new PopupMenu.PopupMenuSection();
        this._painel = new St.BoxLayout({vertical: true, style_class: 'claude-painel', x_expand: true});
        secao.box.add_child(this._painel);
        this.menu.addMenuItem(secao);
        this.menu.connect('open-state-changed', () => {
            vistoEm = agoraEmSegundos();
            this._atualizar();
        });

        this._observarSessoes();
    }

    _observarSessoes() {
        this._pasta = Gio.File.new_for_path(
            GLib.build_filenamev([GLib.get_user_runtime_dir(), 'claude-rosto']));
        GLib.mkdir_with_parents(this._pasta.get_path(), 0o700);
        this._monitor = this._pasta.monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES, null);
        this._monitor.connect('changed', () => this._lerSessoes(true));
        this._lerSessoes(false); // ao entrar na sessão, não repete avisos antigos
        this._relogio = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 15, () => {
            this._lerSessoes(true);
            return GLib.SOURCE_CONTINUE;
        });
    }

    _lerSessoes(avisar) {
        const novas = new Map();
        const arquivos = this._pasta.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
        for (const info of arquivos) {
            const nome = info.get_name();
            if (!nome.endsWith('.json'))
                continue;
            const arquivo = this._pasta.get_child(nome);
            try {
                const sessao = JSON.parse(new TextDecoder().decode(arquivo.load_contents(null)[1]));
                // Terminal fechado à força não avisa que acabou.
                if (sessao.pid && !GLib.file_test(`/proc/${sessao.pid}`, GLib.FileTest.EXISTS)) {
                    arquivo.delete(null);
                    continue;
                }
                novas.set(nome, sessao);
            } catch (erro) {
                console.debug(`claude-rosto: ${nome} ignorado: ${erro.message}`);
            }
        }
        arquivos.close(null);

        const antigas = this._sessoes;
        this._sessoes = novas;
        for (const [nome, aviso] of [...this._avisos]) {
            if (novas.get(nome)?.estado !== antigas.get(nome)?.estado)
                aviso.destroy();
        }
        if (avisar) {
            for (const [nome, sessao] of novas) {
                if (deveAvisar(antigas.get(nome), sessao))
                    this._avisar(nome, TEXTOS[sessao.estado], GLib.path_get_basename(sessao.pasta));
            }
        }
        this._atualizar();
    }

    _avisar(chave, titulo, texto) {
        this._avisos.get(chave)?.destroy();
        if (!this._fonte) {
            this._fonte = new MessageTray.Source({
                title: 'Claude',
                icon: Gio.icon_new_for_string(`${this._extensao.path}/icone.png`),
            });
            this._fonte.connect('destroy', () => (this._fonte = null));
            Main.messageTray.add(this._fonte);
        }
        const aviso = new MessageTray.Notification({source: this._fonte, title: titulo, body: texto});
        aviso.connect('activated', () => this.menu.open());
        aviso.connect('destroy', () => {
            if (this._avisos.get(chave) === aviso)
                this._avisos.delete(chave);
        });
        this._avisos.set(chave, aviso);
        this._fonte.addNotification(aviso);
    }

    _atualizar() {
        const agora = agoraEmSegundos();
        const sessoes = [...this._sessoes.values()];
        const geral = humorGeral(sessoes, agora, vistoEm);
        const terminou = sessoes.some(s => naoVista(s, vistoEm));
        this._caranguejo.mostrar(geral, {
            embaixo: geral === 'precisa' || geral === 'trabalhando' ? CORES[geral] : null,
            emCima: terminou ? CORES.terminou : null,
        });
        this.accessible_name = `Claude: ${TEXTOS[geral]}${terminou ? ' Há algo terminado para ver.' : ''}`;

        this._painel.destroy_all_children();
        this._painel.add_child(new St.Label({text: TEXTOS[geral], style_class: 'claude-status'}));
        for (const sessao of sessoes) {
            const humor = humorDaSessao(sessao, agora, vistoEm);
            const linha = new St.BoxLayout({style_class: 'claude-linha'});
            linha.add_child(new St.Widget({style_class: `claude-bolinha ${humor}`, y_align: Clutter.ActorAlign.CENTER}));
            linha.add_child(new St.Label({text: GLib.path_get_basename(sessao.pasta), x_expand: true}));
            linha.add_child(new St.Label({text: TEXTOS[humor], style_class: 'claude-suave'}));
            this._painel.add_child(linha);
        }
    }

    _onDestroy() {
        this._monitor.cancel();
        GLib.source_remove(this._relogio);
        this._fonte?.destroy();
        super._onDestroy();
    }
});

export default class ClaudeRosto extends Extension {
    enable() {
        this._indicador = new Indicador(this);
        // Posição 1 do centro: logo à direita do relógio.
        Main.panel.addToStatusArea(this.uuid, this._indicador, 1, 'center');
    }

    disable() {
        this._indicador.destroy();
        this._indicador = null;
    }
}

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {COLUNAS, CORES, LINHAS, desenharBolinha, desenharCaranguejo} from './caranguejo.js';
import {TEXTOS, boasVindas, brincadeira, deveAvisar, humorDaSessao, humorGeral, naoVista, textoDoAviso} from './estado.js';

const agoraEmSegundos = () => Date.now() / 1000;

// Fica no módulo para sobreviver ao bloqueio de tela, que recria o indicador.
let vistoEm = agoraEmSegundos();
let cumprimentou = false;

const Caranguejo = GObject.registerClass(
class Caranguejo extends St.DrawingArea {
    _init(pixel) {
        super._init({width: COLUNAS * pixel, height: LINHAS * pixel, y_align: Clutter.ActorAlign.CENTER});
        this._humor = 'parado';
        this._bolinhas = {};
        this._piscando = false;
        this._passo = 0;
        this._acenos = 0;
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
        this._desde = GLib.get_monotonic_time();
        this._piscando = false;
        this._agendar();
    }

    acenar() {
        this._acenos = 16;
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
        let espera = andando ? 250 : this._piscando ? 150 : 4000;
        this._brincando = false;
        if (this._acenos) {
            espera = 250;
        } else if (this._humor === 'terminou') {
            const {brincando, falta} = brincadeira((GLib.get_monotonic_time() - this._desde) / 1e6);
            this._brincando = brincando;
            espera = brincando ? 120 : Math.ceil(falta * 1000);
        }
        this._timer = GLib.timeout_add(GLib.PRIORITY_LOW, espera, () => {
            this._timer = 0;
            this._passo++;
            this._acenos = Math.max(0, this._acenos - 1);
            this._piscando = !andando && !this._acenos && !this._piscando;
            this._agendar();
            this.queue_repaint();
            return GLib.SOURCE_REMOVE;
        });
    }

    vfunc_repaint() {
        const cr = this.get_context();
        const [w, h] = this.get_surface_size();
        const humor = this._acenos ? 'cumprimentando' : this._brincando ? 'brincando' : this._humor;
        desenharCaranguejo(cr, w, h, humor, this._passo, this._piscando);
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
        // Uma vez por login; o desbloqueio da tela recria o indicador, mas não o módulo.
        if (!cumprimentou) {
            this._ola = GLib.timeout_add_seconds(GLib.PRIORITY_LOW, 3, () => {
                this._ola = 0;
                cumprimentou = true;
                this._avisar('boas-vindas', boasVindas(GLib.get_real_name()));
                this._caranguejo.acenar();
                return GLib.SOURCE_REMOVE;
            });
        }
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
                if (deveAvisar(antigas.get(nome), sessao)) {
                    this._avisar(nome, textoDoAviso(sessao, GLib.path_get_basename(sessao.pasta)), () => {
                        vistoEm = Math.max(vistoEm, sessao.quando);
                        this._atualizar();
                        this._abrirTerminal(sessao);
                    });
                }
            }
        }
        this._atualizar();
    }

    _avisar(chave, {titulo, texto}, aoClicar = () => {}) {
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
        aviso.connect('activated', aoClicar);
        aviso.connect('destroy', () => {
            if (this._avisos.get(chave) === aviso)
                this._avisos.delete(chave);
        });
        this._avisos.set(chave, aviso);
        this._fonte.addNotification(aviso);
    }

    _abrirTerminal(sessao) {
        const janela = this._janelaDaSessao(sessao);
        if (!sessao.tela) {
            if (janela)
                Main.activateWindow(janela);
            return;
        }
        // Uma janela minimizada não consegue voltar sozinha: ela só pede atenção, e aqui atendemos.
        this._pararDeEsperarJanela();
        this._pedido = global.display.connect('window-demands-attention', (_tela, pedinte) => {
            if (pedinte.get_pid() === janela?.get_pid())
                Main.activateWindow(pedinte);
        });
        this._fimDoPedido = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1000, () => {
            this._fimDoPedido = 0;
            this._pararDeEsperarJanela();
            return GLib.SOURCE_REMOVE;
        });
        // O GNOME Terminal oferece à busca do sistema um jeito de ir direto para uma aba.
        const aba = GLib.path_get_basename(sessao.tela).replaceAll('_', '-');
        Gio.DBus.session.call('org.gnome.Terminal', '/org/gnome/Terminal/SearchProvider',
            'org.gnome.Shell.SearchProvider2', 'ActivateResult',
            new GLib.Variant('(sasu)', [aba, [], global.get_current_time()]),
            null, Gio.DBusCallFlags.NO_AUTO_START, -1, null, (conexao, resultado) => {
                try {
                    conexao.call_finish(resultado);
                } catch (erro) {
                    console.warn(`claude-rosto: aba do terminal: ${erro.message}`);
                    if (janela)
                        Main.activateWindow(janela);
                }
            });
    }

    _pararDeEsperarJanela() {
        if (this._pedido)
            global.display.disconnect(this._pedido);
        if (this._fimDoPedido)
            GLib.source_remove(this._fimDoPedido);
        this._pedido = this._fimDoPedido = 0;
    }

    /** Sobe pelos processos até achar o dono de uma janela (terminal, VS Code…). */
    _janelaDaSessao(sessao) {
        const janelas = global.display.get_tab_list(Meta.TabList.NORMAL_ALL, null);
        let pid = sessao.pid;
        try {
            while (pid > 1) {
                const janela = janelas.find(j => j.get_pid() === pid);
                if (janela)
                    return janela;
                const stat = new TextDecoder().decode(GLib.file_get_contents(`/proc/${pid}/stat`)[1]);
                pid = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
            }
        } catch (erro) {
            console.debug(`claude-rosto: janela da sessão: ${erro.message}`);
        }
        return null;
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
        this._pararDeEsperarJanela();
        if (this._ola)
            GLib.source_remove(this._ola);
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

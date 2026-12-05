// ═══════════════════════════════════════════════════════════════
// BladeRunner 42 // Filtro CRT para toda la pantalla — creado por davgalle
//
// Lee ~/.config/bladerunner42/crt.json y aplica un shader a todo lo que
// dibuja GNOME Shell. Cambios en el archivo se aplican al momento.
// Seguridad: si el filtro no se ha confirmado, aparece un aviso y se
// desactiva solo a los 20 segundos.
// ═══════════════════════════════════════════════════════════════
import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import Cogl from 'gi://Cogl';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const EFFECT_NAME = 'br42-crt';
const CONFIRM_SECONDS = 20;
const DEFAULTS = {
    enabled: true, confirmed: false, animated: false,
    scanlines: 0.35, mask: 0.25, vignette: 0.45, noise: 0.25, flicker: 0.2,
    tint: 0.0, color: 'cyan', aberration: 1.0, curvature: 0.0, glow: 0.3,
};
const COLORS = {
    cyan: [0.45, 0.9, 1.0], amber: [1.0, 0.7, 0.2], green: [0.3, 1.0, 0.6], white: [1.0, 1.0, 1.0],
};

let DECL = '';
let CODE = '';

const CrtEffect = GObject.registerClass(
class CrtEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        const hooks = Shell.SnippetHook ?? Cogl.SnippetHook;
        this.add_glsl_snippet(hooks.FRAGMENT, DECL, CODE, true);
    }

    _set(name, values) {
        const loc = this.get_uniform_location(name);
        if (loc >= 0)
            this.set_uniform_float(loc, values.length, values);
    }

    update(cfg, time) {
        const n = v => Math.max(0, Math.min(1, Number(v) || 0));
        this._set('br42_scan', [n(cfg.scanlines)]);
        this._set('br42_mask', [n(cfg.mask)]);
        this._set('br42_vig', [n(cfg.vignette)]);
        this._set('br42_noise', [n(cfg.noise)]);
        this._set('br42_flicker', [n(cfg.flicker)]);
        this._set('br42_tint', [n(cfg.tint)]);
        this._set('br42_tintcol', COLORS[cfg.color] ?? COLORS.cyan);
        this._set('br42_aber', [Math.max(0, Math.min(4, Number(cfg.aberration) || 0))]);
        this._set('br42_curve', [Math.max(0, Math.min(0.3, Number(cfg.curvature) || 0))]);
        this._set('br42_glow', [n(cfg.glow)]);
        this._set('br42_time', [time]);
        this._set('br42_res', [global.stage.width, global.stage.height]);
        this.queue_repaint();
    }
});

const ConfirmDialog = GObject.registerClass(
class ConfirmDialog extends ModalDialog.ModalDialog {
    _init(onKeep, onRemove) {
        super._init({styleClass: 'modal-dialog'});
        this._seconds = CONFIRM_SECONDS;
        const box = new St.BoxLayout({vertical: true, style: 'spacing: 12px; padding: 12px; min-width: 420px;'});
        box.add_child(new St.Label({text: 'BLADERUNNER 42 // FILTRO CRT', style: 'font-weight: bold; font-size: 15pt;'}));
        box.add_child(new St.Label({text: '¿Se ve bien la pantalla? Si no respondes, el filtro se quitará solo.'}));
        this._count = new St.Label({text: ''});
        box.add_child(this._count);
        this.contentLayout.add_child(box);
        this.setButtons([
            {label: 'Quitar filtro', action: () => onRemove(), key: Clutter.KEY_Escape, default: true},
            {label: 'Mantener', action: () => onKeep()},
        ]);
        this._tick();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            this._seconds--;
            if (this._seconds <= 0) {
                this._timer = 0;
                onRemove();
                return GLib.SOURCE_REMOVE;
            }
            this._tick();
            return GLib.SOURCE_CONTINUE;
        });
        this.connect('destroy', () => {
            if (this._timer)
                GLib.source_remove(this._timer);
            this._timer = 0;
        });
    }

    _tick() {
        this._count.text = `Se quitará en ${this._seconds} s…`;
    }
});

export default class BladeRunnerCrtExtension extends Extension {
    enable() {
        const read = f => {
            const [, bytes] = GLib.file_get_contents(GLib.build_filenamev([this.path, f]));
            return new TextDecoder().decode(bytes);
        };
        DECL = read('crt-decl.glsl');
        CODE = read('crt-code.glsl');

        this._path = GLib.build_filenamev([GLib.get_user_config_dir(), 'bladerunner42', 'crt.json']);
        this._cfg = {...DEFAULTS};
        this._effect = null;
        this._dialog = null;
        this._animId = 0;
        this._debounceId = 0;
        this._t0 = GLib.get_monotonic_time();

        this._monitor = Gio.File.new_for_path(this._path).monitor_file(Gio.FileMonitorFlags.NONE, null);
        this._monitorId = this._monitor.connect('changed', () => {
            if (this._debounceId)
                GLib.source_remove(this._debounceId);
            this._debounceId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
                this._debounceId = 0;
                this._load();
                this._apply();
                return GLib.SOURCE_REMOVE;
            });
        });

        this._load();
        this._apply();
    }

    disable() {
        if (this._debounceId)
            GLib.source_remove(this._debounceId);
        this._debounceId = 0;
        if (this._monitor) {
            this._monitor.disconnect(this._monitorId);
            this._monitor.cancel();
        }
        this._monitor = null;
        this._closeDialog();
        this._removeEffect();
        this._cfg = null;
    }

    _load() {
        try {
            const [ok, bytes] = GLib.file_get_contents(this._path);
            if (ok)
                this._cfg = {...DEFAULTS, ...JSON.parse(new TextDecoder().decode(bytes))};
        } catch (e) {
            this._cfg = {...DEFAULTS};
        }
    }

    _save() {
        try {
            GLib.mkdir_with_parents(GLib.path_get_dirname(this._path), 0o755);
            GLib.file_set_contents(this._path, JSON.stringify(this._cfg, null, 2));
        } catch (e) {
            console.error(`[br42-crt] no se pudo guardar: ${e.message}`);
        }
    }

    _apply() {
        if (!this._cfg.enabled) {
            this._closeDialog();
            this._removeEffect();
            return;
        }
        if (!this._effect) {
            this._effect = new CrtEffect();
            Main.uiGroup.add_effect_with_name(EFFECT_NAME, this._effect);
        }
        this._update();
        this._setAnimated(!!this._cfg.animated);
        if (!this._cfg.confirmed)
            this._askConfirm();
    }

    _update() {
        if (!this._effect)
            return;
        const t = (GLib.get_monotonic_time() - this._t0) / 1e6;
        this._effect.update(this._cfg, this._cfg.animated ? t % 1000 : 12.3);
    }

    _setAnimated(on) {
        if (on && !this._animId) {
            this._animId = GLib.timeout_add(GLib.PRIORITY_DEFAULT_IDLE, 50, () => {
                this._update();
                return GLib.SOURCE_CONTINUE;
            });
        } else if (!on && this._animId) {
            GLib.source_remove(this._animId);
            this._animId = 0;
        }
    }

    _removeEffect() {
        this._setAnimated(false);
        if (this._effect) {
            Main.uiGroup.remove_effect(this._effect);
            this._effect = null;
        }
    }

    _askConfirm() {
        if (this._dialog)
            return;
        this._dialog = new ConfirmDialog(
            () => {
                this._cfg.confirmed = true;
                this._save();
                this._closeDialog();
            },
            () => {
                this._cfg.enabled = false;
                this._cfg.confirmed = false;
                this._save();
                this._closeDialog();
                this._removeEffect();
            });
        this._dialog.open();
    }

    _closeDialog() {
        if (this._dialog) {
            const d = this._dialog;
            this._dialog = null;
            d.close();
        }
    }
}

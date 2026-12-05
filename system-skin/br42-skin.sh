#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════
#  BladeRunner 42 // SYSTEM SKIN para Ubuntu (GNOME)
#  Creado por davgalle
#
#  Uso:
#    ./br42-skin.sh                      menú interactivo
#    ./br42-skin.sh install  [opciones]  instalar
#    ./br42-skin.sh restore  [opciones]  dejar todo como estaba
#    ./br42-skin.sh status   [--json]    ver qué está instalado
#    ./br42-skin.sh mode-on              MODO LAPD-OS: filtro CRT + fondo + terminal
#    ./br42-skin.sh mode-off             apaga el filtro y devuelve tu fondo
#    ./br42-skin.sh uninstall            quita todo lo de usuario
#  (boot y login son opcionales/avanzados: solo con --parts=boot,login)
#
#  Opciones:
#    --parts=desktop,shell,screensaver,crt,boot,login   (por defecto: todas)
#    --show-grub-menu    mostrar el menú de GRUB 5 s en cada arranque
#    --dry-run           simular sin cambiar nada
#    --yes               no preguntar (modo no interactivo)
#    --root-helper=sudo|pkexec   cómo pedir permisos para boot/login
#
#  Partes:
#    desktop      fondo, pantalla de bloqueo, color de acento, modo oscuro,
#                 colores GTK, fuentes y sonidos del sistema       (usuario)
#    shell        prompt LAPD-OS, banner, comandos y paleta de Ptyxis (usuario)
#    screensaver  salvapantallas por inactividad                    (usuario)
#    crt          filtro de monitor analógico en toda la pantalla   (usuario)
#    boot         animación de arranque (Plymouth) y tema de GRUB    (root)
#    login        logo, aviso y colores de la pantalla de login      (root)
# ═══════════════════════════════════════════════════════════════
set -Eeuo pipefail

VERSION="1.3.1"
SKIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
A="$SKIN_DIR/assets"
MARK_BEGIN=">>> bladerunner42 >>>"
MARK_END="<<< bladerunner42 <<<"
USER_PARTS=(desktop shell screensaver crt)
ROOT_PARTS=(boot login)
ALL_PARTS=(desktop shell screensaver crt boot login)

ACTION=""
PARTS=()
DRY=0
YES=0
SHOW_GRUB_MENU=0
JSON=0
ROOT_HELPER=""
TARGET_USER="${SUDO_USER:-${USER:-$(id -un)}}"
TARGET_HOME="${HOME}"
INTERNAL_ROOT=0

# ─── Estética ───
if [ -t 1 ] || [ -n "${BR42_FORCE_COLOR:-}" ]; then
  C_PH=$'\e[38;2;116;228;255m'; C_AM=$'\e[38;2;255;194;61m'; C_DIM=$'\e[38;2;43;127;153m'
  C_RED=$'\e[38;2;255;59;48m'; C_OK=$'\e[38;2;57;255;156m'; C_RST=$'\e[0m'
else
  C_PH=""; C_AM=""; C_DIM=""; C_RED=""; C_OK=""; C_RST=""
fi
say()  { printf '%s%s%s\n' "$C_PH" "$*" "$C_RST"; }
step() { printf '\n%s▸ %s%s\n' "$C_AM" "$*" "$C_RST"; }
ok()   { printf '  %s✔%s %s\n' "$C_OK" "$C_RST" "$*"; }
info() { printf '  %s·%s %s\n' "$C_DIM" "$C_RST" "$*"; }
warn() { printf '  %s!%s %s\n' "$C_AM" "$C_RST" "$*"; }
err()  { printf '  %s✖ %s%s\n' "$C_RED" "$*" "$C_RST" >&2; }

banner() {
  [ "$JSON" -eq 1 ] && return
  printf '%s' "$C_PH"
  cat <<'EOF'
 ╔══════════════════════════════════════════════════════════╗
 ║   BLADERUNNER 42 // SYSTEM SKIN                          ║
 ║   LAPD-OS PARA UBUNTU // CREADO POR DAVGALLE             ║
 ╚══════════════════════════════════════════════════════════╝
EOF
  printf '%s  v%s%s\n' "$C_DIM" "$VERSION" "$C_RST"
}

trap 'err "Error en la línea $LINENO. No se ha completado la operación; puedes ejecutar «restore» para volver atrás."' ERR

# Ejecuta o simula un comando
run() {
  if [ "$DRY" -eq 1 ]; then
    printf '  %s[simulación]%s %s\n' "$C_DIM" "$C_RST" "$*"
  else
    "$@"
  fi
}

has() { command -v "$1" >/dev/null 2>&1; }
in_list() { local x="$1"; shift; local y; for y in "$@"; do [ "$x" = "$y" ] && return 0; done; return 1; }

# ─── Argumentos ───
parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      install|restore|status) ACTION="$1" ;;
      mode-on) ACTION=install; PARTS=(desktop shell crt) ;;
      mode-off) ACTION=mode-off ;;
      uninstall) ACTION=restore; PARTS=(desktop shell screensaver crt) ;;
      __root) INTERNAL_ROOT=1 ;;
      --parts=*) IFS=',' read -r -a PARTS <<< "${1#*=}" ;;
      --dry-run) DRY=1 ;;
      --yes|-y) YES=1 ;;
      --show-grub-menu) SHOW_GRUB_MENU=1 ;;
      --json) JSON=1 ;;
      --root-helper=*) ROOT_HELPER="${1#*=}" ;;
      --user=*) TARGET_USER="${1#*=}" ;;
      --home=*) TARGET_HOME="${1#*=}" ;;
      -h|--help) sed -n '2,28p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
      *) err "Opción desconocida: $1"; exit 2 ;;
    esac
    shift
  done
  [ ${#PARTS[@]} -eq 0 ] && PARTS=("${ALL_PARTS[@]}")
  local p
  for p in "${PARTS[@]}"; do
    in_list "$p" "${ALL_PARTS[@]}" || { err "Parte desconocida: $p"; exit 2; }
  done
}

# Rutas del usuario objetivo
set_paths() {
  DATA_DIR="$TARGET_HOME/.local/share/bladerunner42"
  STATE_DIR="$DATA_DIR/skin-state"
  CONF_DIR="$TARGET_HOME/.config/bladerunner42"
  BIN_DIR="$TARGET_HOME/.local/bin"
  ROOT_STATE="/var/lib/bladerunner42-skin"
}

# ─── Bloques marcados en archivos de texto ───
# add_block <archivo> <prefijo-comentario> <archivo-con-contenido>
add_block() {
  local file="$1" content="$3"
  remove_block "$file"
  run mkdir -p "$(dirname "$file")"
  if [ "$DRY" -eq 1 ]; then info "[simulación] añadir bloque a $file"; return; fi
  [ -f "$file" ] || : > "$file"
  [ -s "$file" ] && [ -n "$(tail -c1 "$file")" ] && printf '\n' >> "$file"
  cat "$content" >> "$file"
}
remove_block() {
  local file="$1"
  [ -f "$file" ] || return 0
  grep -qF "$MARK_BEGIN" "$file" || return 0
  if [ "$DRY" -eq 1 ]; then info "[simulación] quitar bloque de $file"; return; fi
  sed -i "/$(printf '%s' "$MARK_BEGIN" | sed 's/[]\/$*.^[]/\\&/g')/,/$(printf '%s' "$MARK_END" | sed 's/[]\/$*.^[]/\\&/g')/d" "$file"
  # Si el archivo solo contenía nuestro bloque, se elimina
  if ! grep -q '[^[:space:]]' "$file"; then rm -f "$file"; fi
}

# ─── gsettings con copia de seguridad del valor original ───
GS_BACKUP=""
gs_set() { # gs_set <schema> <key> <valor-gvariant>
  local schema="$1" key="$2" val="$3"
  if ! gsettings writable "$schema" "$key" >/dev/null 2>&1; then
    warn "Ajuste no disponible en este sistema: $schema $key"
    return 0
  fi
  if [ -n "$GS_BACKUP" ] && ! grep -q "^$schema|$key|" "$GS_BACKUP" 2>/dev/null; then
    [ "$DRY" -eq 1 ] || printf '%s|%s|%s\n' "$schema" "$key" "$(gsettings get "$schema" "$key")" >> "$GS_BACKUP"
  fi
  run gsettings set "$schema" "$key" "$val"
}
gs_restore() { # gs_restore <archivo-backup>
  local f="$1" schema key val
  [ -f "$f" ] || return 0
  while IFS='|' read -r schema key val; do
    [ -z "$schema" ] && continue
    run gsettings set "$schema" "$key" "$val" 2>/dev/null || warn "No se pudo restaurar $schema $key"
  done < "$f"
  run rm -f "$f"
}

need_session() {
  if [ "$(id -u)" -eq 0 ]; then
    err "Las partes desktop/shell/screensaver se instalan sin sudo, como tu usuario."
    exit 1
  fi
  if ! has gsettings; then err "Falta gsettings (¿no es un escritorio GNOME?)"; exit 1; fi
  if [ -z "${DBUS_SESSION_BUS_ADDRESS:-}" ] && [ ! -S "/run/user/$(id -u)/bus" ]; then
    warn "No se detecta la sesión gráfica; algunos ajustes pueden no aplicarse."
  fi
}

# ═══════════════════════════════════════════════════════════════
# PARTE: DESKTOP
# ═══════════════════════════════════════════════════════════════
install_desktop() {
  step "ESCRITORIO // fondo, bloqueo, modo oscuro y fuentes"
  need_session
  run mkdir -p "$STATE_DIR"
  GS_BACKUP="$STATE_DIR/desktop.gsettings"

  local bg="$TARGET_HOME/.local/share/backgrounds/bladerunner42.png"
  run install -Dm644 "$A/wallpaper.png" "$bg"
  gs_set org.gnome.desktop.background picture-uri "'file://$bg'"
  gs_set org.gnome.desktop.background picture-uri-dark "'file://$bg'"
  gs_set org.gnome.desktop.background picture-options "'zoom'"
  gs_set org.gnome.desktop.background primary-color "'#010d16'"
  gs_set org.gnome.desktop.screensaver picture-uri "'file://$bg'"
  ok "Fondo y pantalla de bloqueo"

  gs_set org.gnome.desktop.interface color-scheme "'prefer-dark'"
  if gsettings range org.gnome.desktop.interface accent-color 2>/dev/null | grep -q teal; then
    gs_set org.gnome.desktop.interface accent-color "'teal'"
    ok "Modo oscuro y acento cian (teal)"
  else
    ok "Modo oscuro (este sistema no admite color de acento)"
  fi

  run mkdir -p "$TARGET_HOME/.local/share/fonts/bladerunner42"
  run cp "$A"/fonts/*.ttf "$TARGET_HOME/.local/share/fonts/bladerunner42/"
  has fc-cache && run fc-cache -f "$TARGET_HOME/.local/share/fonts" >/dev/null
  ok "Fuentes VT323, Share Tech Mono y Orbitron"

}

restore_desktop() {
  step "ESCRITORIO // restaurando"
  need_session
  gs_restore "$STATE_DIR/desktop.gsettings"
  remove_block "$TARGET_HOME/.config/gtk-4.0/gtk.css"
  remove_block "$TARGET_HOME/.config/gtk-3.0/gtk.css"
  run rm -f "$TARGET_HOME/.local/share/backgrounds/bladerunner42.png"
  run rm -rf "$TARGET_HOME/.local/share/fonts/bladerunner42" "$TARGET_HOME/.local/share/sounds/bladerunner42"
  has fc-cache && run fc-cache -f "$TARGET_HOME/.local/share/fonts" >/dev/null 2>&1 || true
  ok "Escritorio restaurado"
}

# ═══════════════════════════════════════════════════════════════
# PARTE: SHELL
# ═══════════════════════════════════════════════════════════════
install_shell() {
  step "TERMINAL // prompt, banner, comandos y paleta"
  need_session
  run mkdir -p "$STATE_DIR" "$DATA_DIR/shell" "$CONF_DIR" "$BIN_DIR"
  run cp "$A/shell/bashrc.sh" "$A/shell/banner-wide.txt" "$A/shell/banner-compact.txt" "$DATA_DIR/shell/"
  local f
  for f in "$A"/shell/bin/*; do
    case "$(basename "$f")" in br42-crt|br42-screensaverd) continue ;; esac
    run install -m755 "$f" "$BIN_DIR/$(basename "$f")"
  done
  run ln -sf "$SKIN_DIR/br42-skin.sh" "$BIN_DIR/br42-skin"
  ok "Comandos: br42, esper, lapd-status, vk, br42-banner, br42-skin"

  # Dónde está la app
  local launcher=""
  if has bladerunner42; then launcher="$(command -v bladerunner42)"
  else launcher="$(ls -1t "$TARGET_HOME"/Applications/BladeRunner42*.AppImage 2>/dev/null | head -n1 || true)"; fi
  if [ -n "$launcher" ]; then
    [ "$DRY" -eq 1 ] || printf '%s\n' "$launcher" > "$CONF_DIR/launcher"
    ok "App detectada: $launcher"
  else
    warn "No encuentro la app instalada; «br42» la buscará al ejecutarse."
  fi

  [ -f "$STATE_DIR/bashrc.orig" ] || run cp "$TARGET_HOME/.bashrc" "$STATE_DIR/bashrc.orig" 2>/dev/null || true
  local tmp; tmp="$(mktemp)"
  cat > "$tmp" <<EOF
# $MARK_BEGIN
# BladeRunner 42 // LAPD-OS shell (quítalo con: br42-skin restore --parts=shell)
case ":\$PATH:" in *":\$HOME/.local/bin:"*) ;; *) export PATH="\$HOME/.local/bin:\$PATH" ;; esac
[ -r "\$HOME/.local/share/bladerunner42/shell/bashrc.sh" ] && . "\$HOME/.local/share/bladerunner42/shell/bashrc.sh"
# $MARK_END
EOF
  add_block "$TARGET_HOME/.bashrc" "#" "$tmp"
  rm -f "$tmp"
  ok "Prompt LAPD-OS y banner en ~/.bashrc (abre una terminal nueva para verlo)"

  # Paleta de Ptyxis (terminal por defecto en Ubuntu 26.04)
  if has ptyxis || gsettings list-schemas 2>/dev/null | grep -q '^org.gnome.Ptyxis$'; then
    run install -Dm644 "$A/terminal/bladerunner42.palette" "$TARGET_HOME/.local/share/org.gnome.Ptyxis/palettes/bladerunner42.palette"
    local uuid
    uuid="$(gsettings get org.gnome.Ptyxis default-profile-uuid 2>/dev/null | tr -d "'" || true)"
    if [ -n "$uuid" ]; then
      GS_BACKUP="$STATE_DIR/shell.gsettings"
      gs_set "org.gnome.Ptyxis.Profile:/org/gnome/Ptyxis/Profiles/$uuid/" palette "'bladerunner42'"
      gs_set org.gnome.Ptyxis use-system-font "false"
      gs_set org.gnome.Ptyxis font-name "'VT323 16'"
      ok "Ptyxis: paleta «BladeRunner 42» y fuente VT323"
    else
      ok "Paleta copiada. Abre Ptyxis una vez y elígela en Preferencias → Apariencia."
    fi
  else
    info "Ptyxis no está instalado; se omite la paleta."
  fi
}

restore_shell() {
  step "TERMINAL // restaurando"
  need_session
  remove_block "$TARGET_HOME/.bashrc"
  gs_restore "$STATE_DIR/shell.gsettings"
  run rm -f "$TARGET_HOME/.local/share/org.gnome.Ptyxis/palettes/bladerunner42.palette"
  local f
  for f in br42 esper lapd-status vk br42-banner br42-skin; do run rm -f "$BIN_DIR/$f"; done
  # br42-crt se mantiene si el filtro CRT sigue instalado
  run rm -rf "$DATA_DIR/shell"
  run rm -f "$CONF_DIR/launcher"
  ok "Terminal restaurada (copia de tu .bashrc original en $STATE_DIR/bashrc.orig)"
}

# ═══════════════════════════════════════════════════════════════
# PARTE: SCREENSAVER
# ═══════════════════════════════════════════════════════════════
install_screensaver() {
  step "SALVAPANTALLAS // radar de ciudad tras 4 minutos sin actividad"
  need_session
  run mkdir -p "$BIN_DIR" "$CONF_DIR" "$TARGET_HOME/.config/systemd/user"
  run install -m755 "$A/shell/bin/br42-screensaverd" "$BIN_DIR/br42-screensaverd"
  [ -f "$BIN_DIR/br42" ] || run install -m755 "$A/shell/bin/br42" "$BIN_DIR/br42"
  [ -f "$CONF_DIR/screensaver.conf" ] || { [ "$DRY" -eq 1 ] || printf 'IDLE_MIN=4\n' > "$CONF_DIR/screensaver.conf"; }
  run install -m644 "$A/systemd/br42-screensaver.service" "$TARGET_HOME/.config/systemd/user/br42-screensaver.service"
  if has systemctl; then
    run systemctl --user daemon-reload
    run systemctl --user enable --now br42-screensaver.service
    ok "Servicio activo (minutos configurables en ~/.config/bladerunner42/screensaver.conf)"
  else
    warn "Sin systemd de usuario; arranca a mano: br42-screensaverd &"
  fi
  local delay
  delay="$(gsettings get org.gnome.desktop.session idle-delay 2>/dev/null | grep -oE '[0-9]+$' || echo 0)"
  if [ "${delay:-0}" -gt 0 ] && [ "$delay" -le 240 ]; then
    warn "GNOME apaga la pantalla a los $((delay / 60)) min; sube «Apagar pantalla» en Ajustes para ver el salvapantallas."
  fi
}

restore_screensaver() {
  step "SALVAPANTALLAS // restaurando"
  if has systemctl; then
    run systemctl --user disable --now br42-screensaver.service 2>/dev/null || true
  fi
  run rm -f "$TARGET_HOME/.config/systemd/user/br42-screensaver.service" "$BIN_DIR/br42-screensaverd" "$CONF_DIR/screensaver.conf"
  has systemctl && run systemctl --user daemon-reload 2>/dev/null || true
  ok "Salvapantallas desactivado"
}

# ═══════════════════════════════════════════════════════════════
# PARTE: CRT (extensión de GNOME Shell con un shader a pantalla completa)
# ═══════════════════════════════════════════════════════════════
CRT_UUID="bladerunner42-crt@davgalle"
ext_list() { # ext_list add|remove <uuid> — edita org.gnome.shell enabled-extensions
  local op="$1" id="$2" cur new
  cur="$(gsettings get org.gnome.shell enabled-extensions 2>/dev/null || echo '@as []')"
  new="$(python3 -c '
import ast, sys
op, ident, cur = sys.argv[1], sys.argv[2], sys.argv[3]
cur = cur.replace("@as ", "")
try:
    val = ast.literal_eval(cur) if cur.strip() else []
    lst = [x for x in val if isinstance(x, str)] if isinstance(val, (list, tuple)) else []
except Exception:
    lst = []
if op == "add" and ident not in lst: lst.append(ident)
if op == "remove": lst = [x for x in lst if x != ident]
print(str(lst))' "$op" "$id" "$cur")"
  run gsettings set org.gnome.shell enabled-extensions "$new"
}

install_crt() {
  step "FILTRO CRT // pantalla analógica para todo el escritorio"
  need_session
  local E="$TARGET_HOME/.local/share/gnome-shell/extensions/$CRT_UUID"
  run mkdir -p "$E" "$CONF_DIR" "$BIN_DIR"
  run cp "$A/crt/$CRT_UUID"/* "$E/"
  run install -m755 "$A/shell/bin/br42-crt" "$BIN_DIR/br42-crt"
  if [ ! -f "$CONF_DIR/crt.json" ] && [ "$DRY" -eq 0 ]; then
    cat > "$CONF_DIR/crt.json" <<'JSON'
{
  "enabled": true,
  "confirmed": false,
  "animated": false,
  "scanlines": 0.35,
  "mask": 0.25,
  "vignette": 0.45,
  "noise": 0.25,
  "flicker": 0.2,
  "tint": 0.0,
  "color": "cyan",
  "aberration": 1.0,
  "curvature": 0.0,
  "glow": 0.3
}
JSON
  elif [ -f "$CONF_DIR/crt.json" ] && [ "$DRY" -eq 0 ]; then
    "$BIN_DIR/br42-crt" on >/dev/null
  fi
  # GNOME ignora todas las extensiones de usuario si este ajuste está activado
  run mkdir -p "$STATE_DIR"
  GS_BACKUP="$STATE_DIR/crt.gsettings"
  if [ "$(gsettings get org.gnome.shell disable-user-extensions 2>/dev/null)" = "true" ]; then
    gs_set org.gnome.shell disable-user-extensions "false"
    ok "Extensiones de usuario activadas en GNOME (se restaurará al desinstalar)"
  fi
  ext_list add "$CRT_UUID"
  ok "Extensión instalada: $CRT_UUID"
  local known=0
  if [ "$DRY" -eq 0 ] && has gnome-extensions && gnome-extensions info "$CRT_UUID" >/dev/null 2>&1; then
    known=1
    gnome-extensions enable "$CRT_UUID" >/dev/null 2>&1 || true
  fi
  if [ "$known" -eq 1 ]; then
    ok "Filtro activo. Confirma en el aviso o se quitará solo a los 20 s."
  else
    warn "Cierra sesión y vuelve a entrar para activarla (GNOME en Wayland solo carga extensiones nuevas al iniciar sesión)."
  fi
  info "Ajustes: módulo 06 de la app, o  br42-crt on|off|set scanlines=0.5 tint=0.8"
  info "Atajo de emergencia en una terminal:  br42-crt off"
}

restore_crt() {
  step "FILTRO CRT // restaurando"
  need_session
  has gnome-extensions && run gnome-extensions disable "$CRT_UUID" >/dev/null 2>&1 || true
  ext_list remove "$CRT_UUID"
  gs_restore "$STATE_DIR/crt.gsettings"
  run rm -rf "$TARGET_HOME/.local/share/gnome-shell/extensions/$CRT_UUID"
  run rm -f "$BIN_DIR/br42-crt" "$CONF_DIR/crt.json"
  ok "Filtro CRT quitado"
}

# ═══════════════════════════════════════════════════════════════
# PARTES DE ROOT: BOOT (Plymouth + GRUB) y LOGIN (GDM)
# ═══════════════════════════════════════════════════════════════
tpm_fde() {
  # Ubuntu con cifrado de disco por TPM usa un arranque gestionado por snapd:
  # cambiar GRUB o Plymouth ahí puede romper el arranque.
  lsblk -rno LABEL 2>/dev/null | grep -qE '^(ubuntu-data-enc|ubuntu-save-enc|ubuntu-seed)$' && return 0
  [ -d /var/lib/snapd/device/fde ] && return 0
  return 1
}

pf2_name() { # nombre interno de una fuente .pf2 de GRUB
  python3 - "$1" <<'PY' 2>/dev/null || true
import sys, struct
d = open(sys.argv[1], 'rb').read()
i = 0
while i + 8 <= len(d):
    tag = d[i:i+4]; n = struct.unpack('>I', d[i+4:i+8])[0]
    if tag == b'NAME':
        print(d[i+8:i+8+n].rstrip(b'\0').decode()); break
    if tag == b'FILE': i += 8 + n; continue
    i += 8 + n
PY
}

install_boot() {
  step "ARRANQUE // animación Plymouth y menú GRUB"
  if tpm_fde; then
    warn "Cifrado de disco por TPM detectado: se omite el arranque para no romperlo."
    return 0
  fi
  run mkdir -p "$ROOT_STATE"

  # ── Plymouth: copia del tema «spinner» del sistema (incluye las pantallas de contraseña)
  local SP=/usr/share/plymouth/themes/spinner T=/usr/share/plymouth/themes/bladerunner42
  if [ -f "$SP/spinner.plymouth" ] && has update-alternatives && has update-initramfs; then
    if [ ! -f "$ROOT_STATE/plymouth.prev" ]; then
      local prev; prev="$(readlink -f /usr/share/plymouth/themes/default.plymouth 2>/dev/null || true)"
      [ "$DRY" -eq 1 ] || printf '%s\n' "$prev" > "$ROOT_STATE/plymouth.prev"
    fi
    run rm -rf "$T"
    run cp -a "$SP" "$T"
    run rm -f "$T"/throbber-*.png
    run cp "$A"/plymouth/throbber-*.png "$A/plymouth/watermark.png" "$T/"
    if [ "$DRY" -eq 0 ]; then
      mv "$T/spinner.plymouth" "$T/bladerunner42.plymouth"
      sed -i \
        -e 's|^Name=.*|Name=BladeRunner 42|' \
        -e 's|^Description=.*|Description=BladeRunner 42 // LAPD-OS boot (davgalle)|' \
        -e "s|^ImageDir=.*|ImageDir=$T|" \
        -e '/^WatermarkHorizontalAlignment=/d' -e '/^WatermarkVerticalAlignment=/d' \
        -e '/^BackgroundStartColor=/d' -e '/^BackgroundEndColor=/d' \
        "$T/bladerunner42.plymouth"
      sed -i '/^\[two-step\]/a WatermarkHorizontalAlignment=.5\nWatermarkVerticalAlignment=.45\nBackgroundStartColor=0x000000\nBackgroundEndColor=0x000000' "$T/bladerunner42.plymouth"
    fi
    run update-alternatives --install /usr/share/plymouth/themes/default.plymouth default.plymouth "$T/bladerunner42.plymouth" 150
    run update-alternatives --set default.plymouth "$T/bladerunner42.plymouth"
    info "Regenerando initramfs (puede tardar un minuto)…"
    run update-initramfs -u
    ok "Animación de arranque BladeRunner 42"
  else
    warn "No encuentro el tema base de Plymouth o sus herramientas; se omite la animación."
  fi

  # ── GRUB
  if [ -f /etc/default/grub ] && has update-grub; then
    local G=/boot/grub/themes/bladerunner42
    run mkdir -p "$G"
    run cp "$A"/grub/*.png "$A/grub/theme.txt" "$G/"
    local sm="" md=""
    if has grub-mkfont; then
      run grub-mkfont -s 18 -o "$G/br42-18.pf2" "$A/fonts/ShareTechMono-Regular.ttf"
      run grub-mkfont -s 30 -o "$G/br42-30.pf2" "$A/fonts/VT323-Regular.ttf"
      if [ "$DRY" -eq 0 ]; then sm="$(pf2_name "$G/br42-18.pf2")"; md="$(pf2_name "$G/br42-30.pf2")"; fi
    fi
    if [ "$DRY" -eq 0 ]; then
      if [ -n "$sm" ] && [ -n "$md" ]; then
        sed -i -e "s|@FONT_SM@|$sm|g" -e "s|@FONT_MD@|$md|g" "$G/theme.txt"
      else
        sed -i '/@FONT_/d' "$G/theme.txt"
        warn "Sin grub-mkfont: GRUB usará su fuente por defecto."
      fi
    fi
    local cfg; cfg="$(mktemp)"
    {
      echo "# $MARK_BEGIN — BladeRunner 42 // tema de GRUB (davgalle)"
      echo "GRUB_THEME=\"$G/theme.txt\""
      echo "GRUB_GFXMODE=auto"
      if [ "$SHOW_GRUB_MENU" -eq 1 ]; then
        echo "GRUB_TIMEOUT_STYLE=menu"
        echo "GRUB_TIMEOUT=5"
      fi
      echo "# $MARK_END"
    } > "$cfg"
    run install -Dm644 "$cfg" /etc/default/grub.d/99-bladerunner42.cfg
    rm -f "$cfg"
    run update-grub
    if [ "$DRY" -eq 0 ] && ! grep -q bladerunner42 /boot/grub/grub.cfg 2>/dev/null; then
      warn "update-grub no ha incluido el tema; revisa /etc/default/grub."
    else
      ok "Tema de GRUB instalado"
    fi
    if [ "$SHOW_GRUB_MENU" -eq 0 ]; then
      info "Ubuntu oculta el menú de GRUB si solo hay un sistema. Para verlo: mantén Mayús o Esc al arrancar,"
      info "o instala con --show-grub-menu."
    fi
  else
    warn "No encuentro GRUB; se omite su tema."
  fi
}

restore_boot() {
  step "ARRANQUE // restaurando"
  local T=/usr/share/plymouth/themes/bladerunner42
  if [ -d "$T" ]; then
    local prev=""
    [ -f "$ROOT_STATE/plymouth.prev" ] && prev="$(cat "$ROOT_STATE/plymouth.prev")"
    if [ -n "$prev" ] && [ -f "$prev" ] && [ "$prev" != "$T/bladerunner42.plymouth" ]; then
      run update-alternatives --set default.plymouth "$prev"
    else
      run update-alternatives --auto default.plymouth
    fi
    run update-alternatives --remove default.plymouth "$T/bladerunner42.plymouth" || true
    run rm -rf "$T"
    run rm -f "$ROOT_STATE/plymouth.prev"
    info "Regenerando initramfs…"
    run update-initramfs -u
    ok "Animación de arranque original"
  fi
  if [ -f /etc/default/grub.d/99-bladerunner42.cfg ] || [ -d /boot/grub/themes/bladerunner42 ]; then
    run rm -f /etc/default/grub.d/99-bladerunner42.cfg
    run rm -rf /boot/grub/themes/bladerunner42
    has update-grub && run update-grub
    ok "GRUB original"
  fi
}

GDM_CONF=/etc/gdm3/greeter.dconf-defaults
gdm_apply() {
  # Recompila la configuración del login. Se aplica en el siguiente arranque.
  has dconf || return 0
  run dconf update || true
  if [ -d /usr/share/gdm/dconf ] && [ -f /var/lib/gdm3/greeter-dconf-defaults ]; then
    local tmp; tmp="$(mktemp)"
    if [ "$DRY" -eq 1 ]; then info "[simulación] dconf compile /var/lib/gdm3/greeter-dconf-defaults"
    elif dconf compile "$tmp" /usr/share/gdm/dconf 2>/dev/null; then
      install -m644 "$tmp" /var/lib/gdm3/greeter-dconf-defaults
    fi
    rm -f "$tmp"
  fi
}

install_login() {
  step "LOGIN // logo, aviso y colores de la pantalla de acceso"
  if [ ! -f "$GDM_CONF" ]; then
    warn "No encuentro $GDM_CONF (¿no usas GDM?); se omite."
    return 0
  fi
  run mkdir -p "$ROOT_STATE"
  [ -f "$ROOT_STATE/greeter.dconf-defaults.orig" ] || run cp "$GDM_CONF" "$ROOT_STATE/greeter.dconf-defaults.orig"
  run install -Dm644 "$A/gdm-logo.png" /usr/share/pixmaps/bladerunner42-gdm.png
  local tmp; tmp="$(mktemp)"
  cat > "$tmp" <<EOF
# $MARK_BEGIN
[org/gnome/login-screen]
logo='/usr/share/pixmaps/bladerunner42-gdm.png'
banner-message-enable=true
banner-message-text='LAPD-OS // TERMINAL 04-B — ACCESO SOLO PARA PERSONAL AUTORIZADO'

[org/gnome/desktop/interface]
color-scheme='prefer-dark'
accent-color='teal'
# $MARK_END
EOF
  add_block "$GDM_CONF" "#" "$tmp"
  rm -f "$tmp"
  gdm_apply
  ok "Pantalla de login configurada (se verá tras reiniciar)"
  info "Si no aparece tras reiniciar: sudo dpkg-reconfigure gdm3 y reinicia de nuevo."
}

restore_login() {
  step "LOGIN // restaurando"
  [ -f "$GDM_CONF" ] && remove_block "$GDM_CONF"
  run rm -f /usr/share/pixmaps/bladerunner42-gdm.png
  gdm_apply
  ok "Pantalla de login original (tras reiniciar)"
}

# ═══════════════════════════════════════════════════════════════
# ESTADO
# ═══════════════════════════════════════════════════════════════
part_installed() {
  case "$1" in
    desktop)     [ -f "$TARGET_HOME/.local/share/backgrounds/bladerunner42.png" ] ;;
    shell)       grep -qF "$MARK_BEGIN" "$TARGET_HOME/.bashrc" 2>/dev/null ;;
    screensaver) [ -f "$TARGET_HOME/.config/systemd/user/br42-screensaver.service" ] ;;
    crt)         [ -d "$TARGET_HOME/.local/share/gnome-shell/extensions/bladerunner42-crt@davgalle" ] ;;
    boot)        [ -d /usr/share/plymouth/themes/bladerunner42 ] || [ -f /etc/default/grub.d/99-bladerunner42.cfg ] ;;
    login)       grep -qF "$MARK_BEGIN" "$GDM_CONF" 2>/dev/null ;;
  esac
}

do_status() {
  local p first=1
  if [ "$JSON" -eq 1 ]; then
    printf '{'
    for p in "${ALL_PARTS[@]}"; do
      [ $first -eq 1 ] || printf ','
      first=0
      if part_installed "$p"; then printf '"%s":true' "$p"; else printf '"%s":false' "$p"; fi
    done
    local crt_on=false
    grep -qE '"enabled": *true' "$CONF_DIR/crt.json" 2>/dev/null && crt_on=true
    local crt_ok=false
    grep -qE '"confirmed": *true' "$CONF_DIR/crt.json" 2>/dev/null && crt_ok=true
    printf ',"crt_enabled":%s,"crt_confirmed":%s,"tpm_fde":%s}\n' "$crt_on" "$crt_ok" "$(tpm_fde && echo true || echo false)"
    return
  fi
  step "ESTADO"
  for p in "${ALL_PARTS[@]}"; do
    if part_installed "$p"; then ok "$(printf '%-12s INSTALADO' "$p")"; else info "$(printf '%-12s original' "$p")"; fi
  done
  tpm_fde && warn "Cifrado por TPM detectado: la parte «boot» no se puede instalar."
  return 0
}

# ═══════════════════════════════════════════════════════════════
# EJECUCIÓN
# ═══════════════════════════════════════════════════════════════
run_root_parts() {
  local action="$1"; shift
  local parts=("$@")
  [ ${#parts[@]} -eq 0 ] && return 0
  local csv; csv="$(IFS=,; echo "${parts[*]}")"
  local args=(__root "$action" "--parts=$csv" "--user=$TARGET_USER" "--home=$TARGET_HOME" --yes)
  [ "$DRY" -eq 1 ] && args+=(--dry-run)
  [ "$SHOW_GRUB_MENU" -eq 1 ] && args+=(--show-grub-menu)
  if [ "$(id -u)" -eq 0 ] || [ "$DRY" -eq 1 ]; then
    # Como root, o en simulación (no cambia nada), no hace falta pedir permisos
    do_root "$action" "${parts[@]}"; return
  fi
  local helper="$ROOT_HELPER"
  [ -z "$helper" ] && { [ -t 0 ] && helper=sudo || helper=pkexec; }
  step "Se necesitan permisos de administrador para: $csv"
  if [ "$helper" = pkexec ] && has pkexec; then
    BR42_FORCE_COLOR=1 pkexec /bin/bash "$SKIN_DIR/br42-skin.sh" "${args[@]}"
  elif has sudo && [ -t 0 ]; then
    sudo /bin/bash "$SKIN_DIR/br42-skin.sh" "${args[@]}"
  else
    err "No puedo pedir permisos desde aquí. Ejecuta en una terminal:"
    err "  sudo bash \"$SKIN_DIR/br42-skin.sh\" $action --parts=$csv"
    trap - ERR
    exit 3
  fi
}

do_root() {
  local action="$1"; shift
  local p
  for p in "$@"; do "${action}_${p}"; done
}

execute() {
  local action="$1" p
  local u=() r=()
  for p in "${PARTS[@]}"; do
    if in_list "$p" "${USER_PARTS[@]}"; then u+=("$p"); else r+=("$p"); fi
  done
  [ "$DRY" -eq 1 ] && warn "MODO SIMULACIÓN: no se cambia nada."
  if [ ${#u[@]} -gt 0 ]; then
    for p in "${u[@]}"; do "${action}_${p}"; done
  fi
  run_root_parts "$action" "${r[@]}"
  if [ "$DRY" -eq 0 ]; then
    if [ "$action" = install ]; then
      printf '\n%s  INSTALACIÓN COMPLETADA. Para quitarlo todo: br42-skin restore%s\n' "$C_OK" "$C_RST"
      in_list boot "${r[@]}" && printf '%s  Reinicia para ver el arranque y el login.%s\n' "$C_DIM" "$C_RST"
    else
      printf '\n%s  RESTAURACIÓN COMPLETADA.%s\n' "$C_OK" "$C_RST"
    fi
  fi
  return 0
}

menu() {
  banner
  do_status
  cat <<EOF

${C_AM} [1]${C_RST} Instalar TODO
${C_AM} [2]${C_RST} Elegir qué instalar
${C_AM} [3]${C_RST} Simular instalación completa (no cambia nada)
${C_AM} [4]${C_RST} Restaurar TODO al original
${C_AM} [5]${C_RST} Elegir qué restaurar
${C_AM} [0]${C_RST} Salir
EOF
  local opt
  read -r -p "${C_PH} > ${C_RST}" opt
  case "$opt" in
    1) ACTION=install; PARTS=("${ALL_PARTS[@]}") ;;
    2|5)
      [ "$opt" = 2 ] && ACTION=install || ACTION=restore
      PARTS=()
      local p yn
      for p in "${ALL_PARTS[@]}"; do
        read -r -p "  ¿$p? [s/N] " yn
        [[ "$yn" =~ ^[sSyY]$ ]] && PARTS+=("$p")
      done
      [ ${#PARTS[@]} -eq 0 ] && { say "Nada seleccionado."; exit 0; } ;;
    3) ACTION=install; DRY=1; PARTS=("${ALL_PARTS[@]}") ;;
    4) ACTION=restore; PARTS=("${ALL_PARTS[@]}") ;;
    *) exit 0 ;;
  esac
  if [ "$ACTION" = install ] && in_list boot "${PARTS[@]}" && [ "$DRY" -eq 0 ]; then
    local yn
    read -r -p "  ¿Mostrar el menú de GRUB 5 s en cada arranque? [s/N] " yn
    [[ "$yn" =~ ^[sSyY]$ ]] && SHOW_GRUB_MENU=1
  fi
}

main() {
  parse_args "$@"
  if [ "$INTERNAL_ROOT" -eq 1 ]; then
    [ "$(id -u)" -eq 0 ] || { err "Uso interno: requiere root."; exit 1; }
    set_paths
    local p r=()
    for p in "${PARTS[@]}"; do in_list "$p" "${ROOT_PARTS[@]}" && r+=("$p"); done
    do_root "$ACTION" "${r[@]}"
    exit 0
  fi
  [ -z "$ACTION" ] && menu
  set_paths
  case "$ACTION" in
    status) do_status ;;
    mode-off)
      banner
      step "MODO LAPD-OS // apagando"
      if part_installed desktop; then restore_desktop; fi
      if [ -x "$BIN_DIR/br42-crt" ]; then
        run "$BIN_DIR/br42-crt" off
      fi
      printf '\n%s  MODO LAPD-OS DESACTIVADO.%s\n' "$C_OK" "$C_RST" ;;
    install|restore)
      banner
      if [ "$YES" -eq 0 ] && [ "$DRY" -eq 0 ] && [ -t 0 ]; then
        local yn
        read -r -p "${C_PH} ¿${ACTION} de: ${PARTS[*]}? [s/N] ${C_RST}" yn
        [[ "$yn" =~ ^[sSyY]$ ]] || { say "Cancelado."; exit 0; }
      fi
      execute "$ACTION" ;;
  esac
}

main "$@"

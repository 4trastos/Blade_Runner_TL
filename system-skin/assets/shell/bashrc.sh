# ═══════════════════════════════════════════════════════════════
# BladeRunner 42 // LAPD-OS shell — creado por davgalle
# Lo carga ~/.bashrc (bloque marcado por br42-skin.sh).
# Desactivar el banner:  export BR42_NOBANNER=1  antes del bloque.
# ═══════════════════════════════════════════════════════════════
[[ $- != *i* ]] && return

__br42_ph=$'\e[38;2;116;228;255m'
__br42_hi=$'\e[38;2;220;248;255m'
__br42_am=$'\e[38;2;255;194;61m'
__br42_dim=$'\e[38;2;43;127;153m'
__br42_red=$'\e[38;2;255;59;48m'
__br42_rst=$'\e[0m'

__br42_git() {
  local b
  b=$(git symbolic-ref --short HEAD 2>/dev/null) || return 0
  printf -- '─[⎇ %s]' "$b"
}

__br42_prompt() {
  local st=$?
  local mark="\[${__br42_ph}\]▸"
  [ "$st" -ne 0 ] && mark="\[${__br42_red}\]✖ ${st} ▸"
  PS1="\[${__br42_dim}\]┌─[\[${__br42_am}\]LAPD-OS\[${__br42_dim}\]]─[\[${__br42_ph}\]\u@\h\[${__br42_dim}\]]─[\[${__br42_hi}\]\w\[${__br42_dim}\]]\[${__br42_am}\]$(__br42_git)\[${__br42_rst}\]\n\[${__br42_dim}\]└─${mark}\[${__br42_rst}\] "
}

case ";${PROMPT_COMMAND:-};" in
  *";__br42_prompt;"*) ;;
  *) PROMPT_COMMAND="__br42_prompt${PROMPT_COMMAND:+;$PROMPT_COMMAND}" ;;
esac

# Colores de ls/grep a juego
export LS_COLORS="di=38;2;116;228;255:ln=38;2;255;194;61:ex=38;2;255;106;26:*.png=38;2;220;248;255:*.jpg=38;2;220;248;255:*.mp4=38;2;220;248;255"
export GREP_COLORS="mt=38;2;255;194;61"

# Atajos
alias lapd='lapd-status'
alias enhance='esper'

# Banner una sola vez por terminal (las subshells no lo repiten)
if [ -z "${BR42_NOBANNER:-}" ] && [ -z "${BR42_BANNER_SHOWN:-}" ]; then
  export BR42_BANNER_SHOWN=1
  command -v br42-banner >/dev/null 2>&1 && br42-banner
fi

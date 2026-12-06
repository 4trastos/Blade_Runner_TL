<p align="center">
  <img src="docs/banner.png" alt="BladeRunner 42" width="100%">
</p>

<h1 align="center">BladeRunner 42</h1>

<p align="center">
  <b>Un terminal retrofuturista para Ubuntu que convierte tu escritorio en un monitor LAPD-OS.</b><br>
  Fósforo cian, tubos de rayos catódicos, lluvia de neón y un botón que lo cambia todo.
</p>

<p align="center">
  <img alt="Ubuntu" src="https://img.shields.io/badge/Ubuntu-26.04%20LTS-E95420?logo=ubuntu&logoColor=white">
  <img alt="GNOME" src="https://img.shields.io/badge/GNOME-46–50-4A86CF?logo=gnome&logoColor=white">
  <img alt="Electron" src="https://img.shields.io/badge/Electron-app-47848F?logo=electron&logoColor=white">
  <img alt="Versión" src="https://img.shields.io/badge/versión-1.3.1-74e4ff">
  <img alt="Licencia" src="https://img.shields.io/badge/licencia-MIT-ffc23d">
</p>

<p align="center"><i>Creado por <b>davgalle</b></i></p>

---

## ¿Qué es?

**BladeRunner 42** es dos cosas a la vez:

1. **Una app de escritorio** con seis pantallas interactivas de estética *tech-noir*: analizador de fotos con zoom por voz, test de empatía, cabina de videollamada, cabina de un coche patrulla volador, secuenciador de ADN y un archivo de fotos y vídeos.
2. **El MODO LAPD-OS**: un botón que viste tu Ubuntu entero con un **filtro CRT a pantalla completa**, un fondo de ciudad bajo la lluvia y una **terminal LAPD-OS** con prompt, banner y comandos propios. Se apaga igual de fácil.

Todo el arte es procedural u original: la ciudad, el ojo, la foto del ESPER, la música de sintetizador y los sonidos se generan con código.

---

## Capturas

| | |
|---|---|
| ![Menú principal](docs/screenshots/02-menu.png) **Menú principal** | ![ESPER](docs/screenshots/03-esper.png) **ESPER**: zoom y rastreo por comandos |
| ![Test de empatía](docs/screenshots/04-voight-kampff.png) **Test de empatía**: ojo con pupila reactiva | ![Spinner](docs/screenshots/05-spinner.png) **Cabina Spinner**: guía de aproximación, radar y radio |
| ![Vid-Phon](docs/screenshots/06-vidphon.png) **Vid-Phon**: cabina pública con webcam | ![Modo LAPD-OS](docs/screenshots/07-modo-lapd-os.png) **MODO LAPD-OS**: un botón para todo |
| ![Filtro CRT](docs/screenshots/08-filtro-crt.png) **Filtro CRT en todo el escritorio**: 100% custom | ![Filtro CRT](docs/screenshots/08-filtro-crt02.png) **Filtro CRT - Config**: Sin root |

---

## Funciones

### La app

| Módulo | Qué hace |
|---|---|
| **01 · LAPD-OS Terminal** | Seis apps en una pantalla CRT con botonera física y deslizadores. |
| ↳ **ESPER** | Analiza fotos con comandos: `ENHANCE`, `TRACK 45 RIGHT`, `ENHANCE 1100 TO 390`, `PULL BACK`, `HARDCOPY`. Funciona con **tus propias fotos** y analiza color y detalle de la zona apuntada. |
| ↳ **Test de empatía** | Ojo procedural que parpadea, mueve la mirada y dilata la pupila según la pregunta. |
| ↳ **Spinner HUD, Nexus DB, CS-80 Synth, Memory Lab** | Radar, fichas con **tu foto** convertida a ficha impresa, sintetizador tocable con el teclado y recuerdos en foto o vídeo. |
| **02 · Vid-Phon** | Cabina de videollamada con DTMF, monedero y LED rojo. Llama al **555-0000** para verte por la **webcam**, o asigna **un vídeo tuyo** al 555-0042. |
| **03 · Spinner Cockpit** | Guía de aproximación, monitor atmosférico, radar de tráfico y radio policial. Se pilota con las flechas. |
| **04 · Wallace DNA** | Doble hélice animada, escáner de muestras y comparación de secuencias. |
| **05 · Archivo multimedia** | Todas tus fotos y vídeos cargados, reutilizables en cualquier módulo. Admite arrastrar y soltar. |
| **06 · MODO LAPD-OS** | El núcleo: activa o desactiva el modo LAPD-OS en todo el sistema. |

### MODO LAPD-OS (para todo Ubuntu)

- **Filtro CRT a pantalla completa** (extensión de GNOME Shell con un shader GLSL): líneas de barrido, máscara RGB, viñeta, ruido, parpadeo, brillo de fósforo, color corrido y tinte monocromo. **Se ajusta en directo** con deslizadores y tiene cuatro estilos: *Suave*, *Tubo 1982*, *Fósforo* y *Ámbar*.
- **Fondo y pantalla de bloqueo** del Sector 4G, modo oscuro y acento cian.
- **Terminal LAPD-OS**: prompt `┌─[LAPD-OS]─[usuario@equipo]─[~]`, banner de bienvenida y estos comandos:

| Comando | Qué hace |
|---|---|
| `br42` | Abre la app |
| `esper foto.jpg` | Abre una foto directamente en el analizador ESPER |
| `lapd-status` | Informe del equipo con barras de CPU, memoria, disco, temperatura y batería |
| `vk` | Test de empatía interactivo en la terminal |
| `br42-crt on/off/set` | Controla el filtro CRT (`br42-crt set tint=0.8 color=amber`) |

---

## Instalación

> Probado en **Ubuntu 26.04 LTS con GNOME 50**. Debería funcionar en cualquier Ubuntu con GNOME 46 o posterior.

Descarga la última versión desde **[Releases](../../releases)**.

**Opción A: paquete `.deb`** (recomendado, aparece en el menú de aplicaciones)

```bash
sudo apt install ./BladeRunner42-1.3.1.deb
bladerunner42
```

**Opción B: AppImage** (sin instalar nada)

```bash
chmod +x BladeRunner42-1.3.1.AppImage
./BladeRunner42-1.3.1.AppImage
```

> Si el AppImage pide FUSE: `sudo apt install libfuse2t64`

### Activar el MODO LAPD-OS

1. Abre la app y pulsa **6**.
2. Pulsa el **núcleo central**.
3. **Solo la primera vez:** cierra sesión y vuelve a entrar para que GNOME cargue el filtro.
4. Aparece el aviso *«¿Se ve bien la pantalla?»*: pulsa **Mantener**.

A partir de ahí, ON y OFF funcionan al instante.

### Seguridad

- **Sin root:** todo el modo LAPD-OS se instala en tu usuario y no pide contraseña.
- **Red de seguridad del filtro:** si no confirmas que se ve bien, el filtro **se quita solo a los 20 segundos**.
- **Apagado de emergencia:** `br42-crt off` en cualquier terminal.
- **Desinstalar:** el botón **DESINSTALAR TODO** devuelve tu fondo, tu `.bashrc` y tus ajustes de GNOME tal como estaban.

---

## Controles

| Tecla | Acción |
|---|---|
| `Enter` / clic | Saltar la intro |
| `1`–`6` | Abrir módulo |
| `Esc` | Volver al menú |
| `P` | Cambiar fósforo (cian / ámbar / verde) |
| `M` | Silenciar |
| `F11` | Pantalla completa |
| `Ctrl+Q` | Salir |

---

## Desarrollo

```bash
git clone https://github.com/davgalle/bladerunner42.git
cd bladerunner42
npm install
npm run dev      # arranca la app (sin sandbox, para desarrollo)
npm run dist     # genera .deb y AppImage en dist/
```

**Estructura:**

```
main.js              proceso principal: ventana, protocolo br42://, webcam, salvapantallas
preload.js           puente seguro entre la interfaz y el sistema
app/                 interfaz: HTML, CSS y JS sin frameworks
  app.js             módulos, ESPER, test de empatía, synth, Vid-Phon, Spinner…
  intro.js           ciudad procedural, lluvia y música de la intro
  media.js           carga de fotos, vídeos y webcam
  logo.js            logo en SVG
system-skin/
  br42-skin.sh       instalador del modo LAPD-OS (mode-on / mode-off / uninstall / status)
  assets/crt/        extensión de GNOME Shell con el shader CRT
  assets/shell/      prompt, banner y comandos de la terminal
```

**Modos especiales de la app:**

```bash
bladerunner42 --screensaver        # salvapantallas a pantalla completa
bladerunner42 --esper foto.jpg     # abre una foto en ESPER
```

**Avanzado (opcional, no está en la app):** tema de arranque (Plymouth + GRUB) y pantalla de login:

```bash
bash system-skin/br42-skin.sh install --parts=boot,login   # pruébalo antes en una máquina virtual
bash system-skin/br42-skin.sh restore --parts=boot,login
```

---

## Hoja de ruta

- [ ] Paquete en Flathub o PPA
- [ ] Más estilos de filtro (ámbar monocromo, verde terminal, VHS)
- [ ] Atajo de teclado global para el filtro CRT
- [ ] Traducción al inglés

¿Ideas o fallos? Abre un **[issue](../../issues)**. Los *pull requests* son bienvenidos.

---

## Créditos

- **Diseño y desarrollo:** davgalle
- **Fuentes:** [VT323](https://fonts.google.com/specimen/VT323), [Share Tech Mono](https://fonts.google.com/specimen/Share+Tech+Mono) y [Orbitron](https://fonts.google.com/specimen/Orbitron), bajo SIL Open Font License
- **Construido con:** [Electron](https://www.electronjs.org/), Web Audio API, Canvas y GLSL

## Licencia

Código bajo licencia **MIT**: consulta [`LICENSE`](LICENSE).

## Aviso

Proyecto personal y **no oficial**, hecho por un fan del cine *tech-noir* de los años 80. No está afiliado, patrocinado ni respaldado por los titulares de ninguna película, marca o franquicia. Los nombres de marcas pertenecen a sus respectivos propietarios.

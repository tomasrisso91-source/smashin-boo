// Dibujo de la cabeza del dragón (diseño propio). Copiado sin cambios de legacy/dragon.js.
// Cuernos ramificados, barba, melena y bigotes ondulantes, en verde jade; mirando a la derecha.
export const DRAGON_CABEZA_SVG = `
<svg viewBox="0 0 130 90" xmlns="http://www.w3.org/2000/svg"
     stroke="#13200e" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
    <!-- melena que flamea hacia atrás -->
    <path d="M44 26 C30 14 18 16 4 8 C14 20 18 24 26 28 C12 28 6 34 -6 34 C8 40 16 40 26 42 C14 48 8 56 -2 62 C14 60 24 54 34 52 C28 60 26 68 22 78 C34 70 40 62 46 56 Z" fill="#6f8259"/>
    <path d="M26 42 C16 46 10 52 4 58 C14 56 22 52 32 50 Z" fill="#4d5e3c" stroke="none"/>
    <!-- cuernos ramificados (como de ciervo): borde oscuro y color hueso encima -->
    <path d="M52 24 C46 12 40 4 26 0 M40 8 C40 2 44 -4 48 -8 M33 3 C28 -2 22 -4 16 -4" fill="none" stroke-width="6"/>
    <path d="M52 24 C46 12 40 4 26 0 M40 8 C40 2 44 -4 48 -8 M33 3 C28 -2 22 -4 16 -4" fill="none" stroke="#e8dcc0" stroke-width="3"/>
    <path d="M62 22 C60 10 58 2 50 -6 M58 8 C62 4 66 0 72 -2" fill="none" stroke-width="6"/>
    <path d="M62 22 C60 10 58 2 50 -6 M58 8 C62 4 66 0 72 -2" fill="none" stroke="#e8dcc0" stroke-width="3"/>
    <!-- mandíbula inferior con boca abierta -->
    <path d="M58 56 L112 60 C118 66 108 74 96 72 L64 68 C54 66 52 58 58 56 Z" fill="#3f6233"/>
    <path d="M66 60 L104 63 C102 67 98 68 94 68 L68 65 Z" fill="#7a1f1f" stroke="none"/>
    <path d="M72 66 L75 61 L78 66 M84 67 L87 62 L90 67" fill="#fff" stroke-width="1.6"/>
    <!-- barba debajo de la mandíbula -->
    <path d="M62 68 C60 78 66 84 58 92 C70 88 72 80 76 70 Z" fill="#6f8259"/>
    <path d="M78 70 C78 78 84 82 80 90 C90 84 90 78 90 71 Z" fill="#6f8259"/>
    <!-- cabeza -->
    <path d="M32 46 C28 26 50 16 72 20 L112 30 C126 33 126 50 114 53 L92 55 C78 66 48 68 36 60 Z" fill="#6e9a52"/>
    <!-- sombra plana -->
    <path d="M36 56 C52 62 74 60 90 52 L114 50 C110 53 104 54 92 55 C78 66 48 68 38 60 Z" fill="#3f6233" stroke="none"/>
    <!-- escamas en la frente -->
    <path d="M44 34 q4 -4 8 0 M52 30 q4 -4 8 0 M48 42 q4 -4 8 0 M40 44 q4 -4 8 0" fill="none" stroke="#26401f" stroke-width="1.6"/>
    <!-- brillo -->
    <path d="M74 24 L104 31 L100 34 L76 29 Z" fill="#b4d494" stroke="none"/>
    <!-- dientes de arriba -->
    <path d="M76 55 L79 61 L82 55 L85 61 L88 55 L91 60 L94 54" fill="#fff" stroke-width="1.6"/>
    <!-- ojo ámbar -->
    <path d="M60 34 L80 32 L76 42 L62 41 Z" fill="#fff3c4"/>
    <path d="M70 33 L75 33 L73 41 L69 41 Z" fill="#ffb300" stroke="none"/>
    <path d="M71 35 L73 35 L72 39 Z" fill="#13200e" stroke="none"/>
    <!-- ceja -->
    <path d="M54 30 L84 26" stroke-width="4"/>
    <!-- fosa nasal -->
    <path d="M112 37 L116 39" stroke-width="2.4"/>
    <!-- bigotes largos que ondulan: borde oscuro y color hueso encima -->
    <g class="bigote bigote--arriba">
        <path d="M112 34 C130 18 140 44 166 20 C186 2 202 26 232 4" fill="none" stroke-width="4.5"/>
        <path d="M112 34 C130 18 140 44 166 20 C186 2 202 26 232 4" fill="none" stroke="#eee6cc" stroke-width="2.4"/>
    </g>
    <g class="bigote bigote--abajo">
        <path d="M108 54 C126 70 142 50 164 76 C182 98 202 82 230 104" fill="none" stroke-width="4.5"/>
        <path d="M108 54 C126 70 142 50 164 76 C182 98 202 82 230 104" fill="none" stroke="#eee6cc" stroke-width="2.4"/>
    </g>
</svg>`

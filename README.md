# Lirios rosa palo

Página estática con un ramo de lirios color rosa palo en 3D, dibujado con arte ASCII y girando, con un carrusel de fotos debajo. Está hecha con HTML, CSS y JavaScript propios: sin dependencias ni recursos externos.

**En línea:** https://xtroyad.github.io/lirios-rosa-palo/

## Cómo verla

Haz doble clic en `index.html`, o desde PowerShell, dentro de la carpeta del proyecto:

```powershell
start index.html
```

## Fotos

Pasa de una a otra con las flechas o deslizando. Al pulsar una se abre a pantalla completa: se amplía y reduce con los botones **+** y **−**, la rueda del ratón, pellizcando o tocando la foto, y se arrastra para moverse por ella.

## Si el ramo no gira

La página respeta la preferencia de movimiento reducido (`prefers-reduced-motion`) y en ese caso muestra el ramo quieto, de frente. En Windows 11 las animaciones se activan en **Configuración → Accesibilidad → Efectos visuales → Efectos de animación**.

## Cómo funciona

1. El ramo (lirios, capullos, hojas, papel y lazo) se modela en 3D como una nube de puntos.
2. En cada fotograma se gira, se proyecta y se conserva el punto más cercano de cada muestra, con seis muestras por carácter.
3. En los bordes de cada pétalo se elige el carácter por su forma; en el interior, por la luz que recibe.

## Archivos

| Archivo      | Contenido                                |
| ------------ | ---------------------------------------- |
| `index.html` | Estructura de la página                  |
| `styles.css` | Fondo, título y tamaño del lienzo        |
| `ramo.js`    | Modelo 3D del ramo y dibujo con ASCII    |
| `fotos.js`   | Carrusel y visor con zoom                |
| `fotos/`     | Las fotos del carrusel                   |

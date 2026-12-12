/*
 * Ramo de lirios en 3D dibujado con caracteres ASCII.
 *
 * 1. El ramo se modela como una nube de puntos (posición, normal y material).
 * 2. En cada fotograma se gira, se proyecta y se guarda el punto más cercano
 *    de cada muestra (z-buffer), con 2 x 3 muestras por carácter.
 * 3. Cada carácter se elige por su forma (en los bordes) o por su luz (dentro).
 */
(() => {
  'use strict';

  const lienzo = document.getElementById('ramo');
  const escena = lienzo.parentElement;
  const ctx = lienzo.getContext('2d');

  /* ---------- Materiales ---------- */

  const COLORES = [
    [255, 233, 232], // 0  pétalo claro
    [246, 196, 202], // 1  pétalo rosa palo
    [228, 156, 170], // 2  pétalo rosa intenso
    [180, 84, 112],  // 3  nervio
    [197, 209, 146], // 4  garganta
    [168, 70, 100],  // 5  motas
    [194, 214, 128], // 6  filamento
    [214, 118, 70],  // 7  antera
    [112, 150, 88],  // 8  tallo
    [134, 172, 106], // 9  hoja
    [206, 170, 158], // 10 papel
    [236, 216, 206], // 11 borde del papel
    [212, 92, 124],  // 12 lazo
    [250, 244, 234], // 13 florecillas
  ];
  const CLARO = 0, ROSA = 1, INTENSO = 2, NERVIO = 3, GARGANTA = 4, MOTA = 5,
    FILAMENTO = 6, ANTERA = 7, TALLO = 8, HOJA = 9, PAPEL = 10, BORDE = 11,
    LAZO = 12, FLORECILLA = 13;
  const NIVELES = 10;
  const SOMBRA = [138, 62, 92]; // tono de los pétalos en sombra

  /* ---------- Vectores ---------- */

  const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const escala = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const cruz = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const unitario = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const base = (eje) => {
    const ref = Math.abs(eje[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = unitario(cruz(ref, eje));
    return [e1, cruz(eje, e1)];
  };
  const azar = (semilla) => () => {
    semilla = (semilla * 16807) % 2147483647;
    return semilla / 2147483647;
  };

  /* ---------- Modelado ---------- */

  function construir(paso) {
    const pos = [], nor = [], mat = [], pieza = [];
    let piezas = 0;

    const punto = (p, n, m) => {
      pos.push(p[0], p[1], p[2]);
      nor.push(n[0], n[1], n[2]);
      mat.push(m);
      pieza.push(piezas);
    };
    const pasos = (largo, minimo = 2) => Math.max(minimo, Math.ceil(largo / paso));

    // Superficie paramétrica f(u, v) con u, v entre 0 y 1
    function superficie(f, largoU, largoV, material) {
      piezas++;
      const nu = pasos(largoU), nv = pasos(largoV), h = 0.002;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const um = Math.min(0.98, Math.max(0.02, u));
        for (let j = 0; j <= nv; j++) {
          const v = j / nv;
          const m = material(u, v);
          if (m < 0) continue;
          const vm = Math.min(0.99, Math.max(0.01, v));
          const q = f(um, vm);
          const du = suma(f(um + h, vm), q, -1);
          const dv = suma(f(um, vm + h), q, -1);
          punto(f(u, v), unitario(cruz(du, dv)), m);
        }
      }
    }

    function tubo(curva, largo, radio, material) {
      piezas++;
      const n = pasos(largo), m = pasos(2 * Math.PI * radio, 6);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const c = curva(t);
        const tg = unitario(suma(curva(Math.min(1, t + 0.01)), curva(Math.max(0, t - 0.01)), -1));
        const [a, b] = base(tg);
        for (let j = 0; j < m; j++) {
          const g = (j / m) * 2 * Math.PI;
          const d = suma(escala(a, Math.cos(g)), b, Math.sin(g));
          punto(suma(c, d, radio), d, material);
        }
      }
    }

    // Elipsoide definido por su centro y sus tres semiejes (perpendiculares)
    function elipsoide(c, a, b, d, material) {
      piezas++;
      const ejes = [a, b, d];
      const largos = ejes.map((e) => Math.hypot(e[0], e[1], e[2]));
      const mayor = Math.max(...largos);
      const n = pasos(Math.PI * mayor, 5), m = pasos(2 * Math.PI * mayor, 8);
      for (let i = 0; i <= n; i++) {
        const f = (i / n) * Math.PI;
        for (let j = 0; j < m; j++) {
          const g = (j / m) * 2 * Math.PI;
          const k = [Math.sin(f) * Math.cos(g), Math.sin(f) * Math.sin(g), Math.cos(f)];
          let p = c, nn = [0, 0, 0];
          for (let e = 0; e < 3; e++) {
            p = suma(p, ejes[e], k[e]);
            nn = suma(nn, ejes[e], k[e] / (largos[e] * largos[e]));
          }
          punto(p, unitario(nn), material);
        }
      }
    }

    const bezier = (a, b, c) => (t) => {
      const s = 1 - t;
      return [0, 1, 2].map((i) => s * s * a[i] + 2 * s * t * b[i] + t * t * c[i]);
    };

    /* --- Perfil del tépalo: sale hacia delante, se abre y se curva atrás --- */
    const PERFIL = [];
    for (let i = 0, r = 0, h = 0; i <= 100; i++) {
      PERFIL.push([r, h]);
      const fi = 0.85 + 0.85 * Math.pow(i / 100, 1.8);
      r += Math.sin(fi) / 100;
      h += Math.cos(fi) / 100;
    }
    const perfil = (u) => {
      const x = Math.min(99.999, Math.max(0, u * 100));
      const i = x | 0, k = x - i;
      return [
        PERFIL[i][0] + (PERFIL[i + 1][0] - PERFIL[i][0]) * k,
        PERFIL[i][1] + (PERFIL[i + 1][1] - PERFIL[i][1]) * k,
      ];
    };

    function lirio(centro, eje, giro, tam, semilla) {
      const rnd = azar(semilla);
      const [e1, e2] = base(eje);
      const mundo = (x, y, z) => suma(suma(suma(centro, e1, x * tam), e2, y * tam), eje, z * tam);

      for (let k = 0; k < 6; k++) {
        const interior = k % 2 === 1;
        const ang = giro + (k * Math.PI) / 3;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const largo = interior ? 0.64 : 0.68;
        const ancho = interior ? 0.175 : 0.115;
        const media = (u) =>
          ancho * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.85))), 0.85) + 0.022 * (1 - u);
        const motas = [];
        for (let i = 0; interior && i < 9; i++) {
          motas.push([0.22 + rnd() * 0.3, (rnd() < 0.5 ? -1 : 1) * (0.18 + rnd() * 0.45)]);
        }

        const f = (u, v01) => {
          const v = v01 * 2 - 1;
          const w = media(u);
          const [r, h] = perfil(u);
          const rr = r * largo;
          const z = h * largo + 0.5 * v * v * w
            - 0.022 * Math.exp(-v * v * 30) * Math.sin(Math.PI * u)
            + 0.012 * Math.sin(u * 28) * v * v * v * v
            + (interior ? 0.012 : -0.012);
          return mundo(rr * ca - v * w * sa, rr * sa + v * w * ca, z);
        };

        superficie(f, largo * tam * 1.15, 2.2 * ancho * tam, (u, v01) => {
          const v = v01 * 2 - 1, av = Math.abs(v);
          if (u < 0.14) return GARGANTA;
          if (av < 0.11 && u < 0.86) return NERVIO;
          if (motas.some(([mu, mv]) => Math.hypot((u - mu) * largo, (v - mv) * media(u)) < 0.017)) return MOTA;
          if (av > 0.74 || u > 0.93) return CLARO;
          if (u < (interior ? 0.32 : 0.55)) return INTENSO;
          return ROSA;
        });
      }

      // Seis estambres que asoman de la flor sin salirse de los pétalos
      for (let k = 0; k < 6; k++) {
        const ang = giro + (k * Math.PI) / 3 + Math.PI / 6 + (rnd() - 0.5) * 0.3;
        const alcance = 0.15 + rnd() * 0.05;
        const altura = 0.27 + rnd() * 0.05;
        const curva = (t) => {
          const r = alcance * Math.pow(t, 1.8);
          return mundo(r * Math.cos(ang), r * Math.sin(ang), altura * t);
        };
        tubo(curva, 0.35 * tam, 0.004 * tam, FILAMENTO);
        const lado = suma(escala(e1, -Math.sin(ang)), e2, Math.cos(ang));
        const [a, b] = base(lado);
        elipsoide(curva(1), escala(lado, 0.034 * tam), escala(a, 0.014 * tam), escala(b, 0.014 * tam), ANTERA);
      }

      // Pistilo con estigma de tres lóbulos
      const pistilo = (t) => mundo(0.06 * t * t, 0.05 * t * t, 0.36 * t);
      tubo(pistilo, 0.4 * tam, 0.008 * tam, FILAMENTO);
      for (let k = 0; k < 3; k++) {
        const g = (k * 2 * Math.PI) / 3;
        const c = suma(suma(pistilo(1), e1, 0.016 * tam * Math.cos(g)), e2, 0.016 * tam * Math.sin(g));
        const r = 0.018 * tam;
        elipsoide(c, escala(e1, r), escala(e2, r), escala(eje, r), HOJA);
      }
    }

    function capullo(inicio, eje) {
      const [e1, e2] = base(eje);
      const f = (u, v) => {
        const g = v * 2 * Math.PI;
        const r = 0.085 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.8))), 0.85)
          * (1 + 0.1 * Math.cos(3 * g)) + 0.018 * (1 - u);
        return suma(suma(suma(inicio, eje, 0.34 * u), e1, r * Math.cos(g)), e2, r * Math.sin(g));
      };
      superficie(f, 0.36, 0.58, (u, v) => {
        if (u < 0.22) return HOJA;
        if (Math.cos(v * 6 * Math.PI) > 0.93) return NERVIO;
        return u > 0.72 ? ROSA : INTENSO;
      });
    }

    const nudo = [0, -1.12, 0];
    const centroRamo = [0, 0.0, 0]; // flores pegadas al papel: asoman menos los tallos

    function tallo(desde, eje, i) {
      const g = i * 2.4;
      const atado = [0.06 * Math.cos(g), nudo[1], 0.06 * Math.sin(g)];
      const medio = suma(desde, eje, -0.42);
      tubo(bezier(desde, medio, atado), 1.9, 0.016, TALLO);
      const pie = [atado[0] * 4.2, -1.9 + 0.09 * Math.sin(g * 3), atado[2] * 4.2];
      tubo(bezier(atado, [atado[0] * 1.3, -1.45, atado[2] * 1.3], pie), 0.85, 0.022, TALLO);
    }

    /* --- Seis lirios grandes y cinco capullos asomando --- */
    const direccion = (polar, azimut) => [
      Math.sin(polar) * Math.sin(azimut),
      Math.cos(polar),
      Math.sin(polar) * Math.cos(azimut),
    ];
    const cabezas = [unitario([0, 1, 0.3])];
    for (let k = 0; k < 5; k++) cabezas.push(direccion(1.16, (k * 2 * Math.PI) / 5));
    cabezas.forEach((eje, i) => {
      const c = suma(centroRamo, eje, i === 0 ? 1.28 : 1.04);
      lirio(c, eje, 0.52 + i * 0.05, i === 0 ? 1.18 : 1.22, 31 + i * 97);
      tallo(c, eje, i);
    });
    for (let k = 0; k < 5; k++) {
      const eje = direccion(0.74, ((2 * k + 1) * Math.PI) / 5);
      const inicio = suma(centroRamo, eje, 1.3);
      capullo(inicio, eje);
      tallo(inicio, eje, k + 7);
    }

    /* --- Hojas largas entre las flores --- */
    for (let k = 0; k < 6; k++) {
      const g = 0.95 + (k * 2 * Math.PI) / 6;
      const fuera = [Math.sin(g), 0, Math.cos(g)];
      const lado = [Math.cos(g), 0, -Math.sin(g)];
      const alcance = 1.15 + 0.14 * Math.sin(k * 2.1);
      const f = (u, v01) => {
        const v = v01 * 2 - 1;
        const w = 0.13 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.8))), 0.9) + 0.012 * (1 - u);
        const p = suma([0, -0.55, 0], fuera, alcance * u);
        p[1] += 1.25 * u - 0.62 * u * u + 0.4 * v * v * w;
        return suma(p, lado, v * w);
      };
      superficie(f, 1.75, 0.3, (u, v) => (Math.abs(v - 0.5) < 0.06 ? TALLO : HOJA));
    }

    /* --- Florecillas blancas de relleno --- */
    const rnd = azar(4321);
    for (let i = 0; i < 14; i++) {
      const eje = direccion(0.35 + rnd() * 1.2, rnd() * 2 * Math.PI);
      const c = suma(centroRamo, eje, 1.4 + rnd() * 0.22);
      for (let j = 0; j < 4; j++) {
        const p = suma(c, [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], 0.13);
        elipsoide(p, [0.022, 0, 0], [0, 0.022, 0], [0, 0, 0.022], FLORECILLA);
      }
    }

    /* --- Papel: cono plisado con el borde en picos y falda bajo el lazo --- */
    const cono = (u, v) => {
      const a = u * 2 * Math.PI;
      const arriba = 0.05 + 0.24 * Math.pow(Math.abs(Math.sin(a * 3)), 0.7) - 0.08 * Math.cos(a);
      const y = nudo[1] + (arriba - nudo[1]) * v;
      const t = (y - nudo[1]) / 1.18;
      const r = (0.17 + 0.52 * Math.pow(Math.max(0, t), 0.9)) * (1 + 0.06 * Math.sin(a * 12) * v);
      return [r * Math.sin(a), y, r * Math.cos(a)];
    };
    superficie(cono, 5.6, 1.6, (u, v) => {
      if (v > 0.955) return BORDE;
      return Math.sin(u * 24 * Math.PI) > 0.9 ? BORDE : PAPEL;
    });
    const falda = (u, v) => {
      const a = u * 2 * Math.PI;
      const y = nudo[1] - v * (0.3 + 0.09 * Math.abs(Math.sin(a * 4)));
      const r = (0.17 + 0.2 * v) * (1 + 0.09 * Math.sin(a * 10) * v);
      return [r * Math.sin(a), y, r * Math.cos(a)];
    };
    superficie(falda, 2.4, 0.42, (u, v) => (v > 0.87 ? BORDE : PAPEL));

    /* --- Lazo --- */
    superficie((u, v) => {
      const a = u * 2 * Math.PI;
      return [0.205 * Math.sin(a), nudo[1] - 0.065 + 0.13 * v, 0.205 * Math.cos(a)];
    }, 1.3, 0.13, () => LAZO);

    const cinta = (camino, ancho) => (u, v) => {
      const p = camino(u);
      const q = camino(u + 0.004), r = camino(u - 0.004);
      const n = unitario([r[1] - q[1], q[0] - r[0], 0]);
      return suma(p, n, (v - 0.5) * ancho(u));
    };
    for (const s of [-1, 1]) {
      const lazada = (u) => {
        const t = u * Math.PI;
        return [
          s * 0.44 * Math.sin(t),
          nudo[1] + 0.15 * Math.sin(2 * t) + 0.07 * Math.sin(t),
          0.24 + 0.07 * Math.sin(t),
        ];
      };
      superficie(cinta(lazada, (u) => 0.045 + 0.07 * Math.sin(u * Math.PI)), 1.05, 0.12,
        (u, v) => (Math.abs(v - 0.5) > 0.36 ? ROSA : LAZO));
      const cola = (u) => [
        s * (0.03 + 0.32 * u),
        nudo[1] - 0.66 * u,
        0.25 + 0.14 * u + 0.04 * Math.sin(u * 7),
      ];
      superficie(cinta(cola, () => 0.11), 0.78, 0.11, (u, v) => {
        if (Math.abs(v - 0.5) < (u - 0.86) * 3) return -1; // corte en V de la punta
        return Math.abs(v - 0.5) > 0.36 ? ROSA : LAZO;
      });
    }
    elipsoide([0, nudo[1], 0.26], [0.085, 0, 0], [0, 0.075, 0], [0, 0, 0.06], LAZO);

    return {
      total: mat.length,
      pos: Float32Array.from(pos),
      nor: Float32Array.from(nor),
      mat: Uint8Array.from(mat),
      pieza: Uint16Array.from(pieza),
    };
  }

  /* ---------- Caracteres ---------- */

  // Cobertura de cada carácter en sus 6 zonas (2 columnas x 3 filas)
  const FORMAS = [
    ['`', '100000'], ["'", '010000'], ['"', '110000'], ['-', '001100'],
    [',', '000010'], ['.', '000001'], ['_', '000011'], [':', '001010'],
    ['|', '101010'], ['|', '010101'], ['/', '010110'], ['/', '011010'],
    ['\\', '101001'], ['\\', '100101'], ['7', '110110'], ['F', '111010'],
    ['J', '010111'], ['L', '101011'], ['P', '111110'], ['9', '111101'],
    ['b', '101111'], ['d', '011111'], ['*', '111100'], ['m', '001111'],
  ];
  const RAMPA = ':;=+*o%#&@';
  const TRAMA = '.::-;;==++'; // más ligera, para que las flores destaquen

  const TABLA = Array.from({ length: 64 }, (_, mascara) => {
    let mejor = ' ', distancia = Infinity;
    for (const [c, zonas] of FORMAS) {
      let d = 0;
      for (let i = 0; i < 6; i++) d += Math.abs(((mascara >> i) & 1) - Number(zonas[i]));
      if (d < distancia) [mejor, distancia] = [c, d];
    }
    return mejor;
  });

  // Columnas del atlas. Los de relleno llevan detrás un fondo tenue del mismo
  // color, para que los pétalos se vean sólidos aunque la letra sea pequeña.
  const JUEGO = [];
  const columnas = (caracteres, fondo) =>
    [...caracteres].map((c) => JUEGO.push({ c, fondo }) - 1);
  const COLUMNA_RAMPA = columnas(RAMPA, 0.24);
  const COLUMNA_TRAMA = columnas(TRAMA, 0.15);
  const COLUMNA_FORMA = columnas(TABLA.join(''), 0);

  // Cada carácter se pinta una sola vez por color y luego se copia
  function crearAtlas(cw, ch) {
    const atlas = document.createElement('canvas');
    atlas.width = JUEGO.length * cw;
    atlas.height = COLORES.length * NIVELES * ch;
    const a = atlas.getContext('2d');
    a.font = `bold ${Math.round(ch * 1.12)}px Consolas, "Cascadia Mono", Menlo, "DejaVu Sans Mono", monospace`;
    a.textAlign = 'center';
    a.textBaseline = 'middle';
    COLORES.forEach((rgb, m) => {
      for (let n = 0; n < NIVELES; n++) {
        const luz = n / (NIVELES - 1);
        const k = 0.46 + 0.54 * luz;
        const tono = (m <= NERVIO
          ? rgb.map((x, i) => Math.round(SOMBRA[i] + (x - SOMBRA[i]) * (0.2 + 0.8 * luz)))
          : rgb.map((x) => Math.round(x * k))
        ).join(',');
        const y = (m * NIVELES + n) * ch;
        JUEGO.forEach(({ c, fondo }, i) => {
          a.save();
          a.beginPath();
          a.rect(i * cw, y, cw, ch);
          a.clip();
          if (fondo) {
            a.fillStyle = `rgba(${tono},${fondo})`;
            a.fillRect(i * cw, y, cw, ch);
          }
          a.fillStyle = `rgb(${tono})`;
          a.fillText(c, i * cw + cw / 2, y + ch / 2);
          a.restore();
        });
      }
    });
    return atlas;
  }

  /* ---------- Cámara y dibujo ---------- */

  const DIST = 6.5;
  const INCLINACION = 0.3; // la cámara mira ligeramente desde arriba
  const CP = Math.cos(INCLINACION), SP = Math.sin(INCLINACION);
  const LUZ = unitario([-0.35, 0.4, 0.85]);
  const VUELTA_MS = 18000;

  let v = null; // estado que depende del tamaño de la ventana

  // Extensión máxima del ramo en pantalla a lo largo de una vuelta completa
  function medir(modelo) {
    let x = 0, abajo = Infinity, arriba = -Infinity;
    for (let a = 0; a < 16; a++) {
      const c = Math.cos((a * Math.PI) / 8), s = Math.sin((a * Math.PI) / 8);
      for (let i = 0; i < modelo.total; i++) {
        const px = modelo.pos[3 * i], py = modelo.pos[3 * i + 1], pz = modelo.pos[3 * i + 2];
        const z1 = c * pz - s * px;
        const w = DIST - (SP * py + CP * z1);
        const X = (c * px + s * pz) / w, Y = (CP * py - SP * z1) / w;
        x = Math.max(x, Math.abs(X));
        abajo = Math.min(abajo, Y);
        arriba = Math.max(arriba, Y);
      }
    }
    return { x, abajo, arriba };
  }

  const boceto = construir(0.07);
  const caja = medir(boceto);

  function preparar() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const anchoCss = escena.clientWidth, altoCss = escena.clientHeight;
    const altoCelda = Math.min(10, Math.max(6, Math.min(altoCss, anchoCss * 1.3) / 108));
    const ch = Math.max(6, Math.round(altoCelda * dpr));
    const cw = Math.max(4, Math.round(ch * 0.58));
    const escalaPx = Math.min(
      (anchoCss * dpr) / (2 * caja.x),
      (altoCss * dpr) / (caja.arriba - caja.abajo),
    ) * 0.98;
    const cols = Math.max(1, Math.min(Math.floor((anchoCss * dpr) / cw), Math.ceil((2 * caja.x * escalaPx) / cw) + 2));
    const filas = Math.max(1, Math.floor((altoCss * dpr) / ch));
    const sw = cw / 2, sh = ch / 3;

    lienzo.width = cols * cw;
    lienzo.height = filas * ch;
    lienzo.style.width = `${lienzo.width / dpr}px`;
    lienzo.style.height = `${lienzo.height / dpr}px`;

    const ancho = cols * 2, alto = filas * 3;
    v = {
      cols, filas, cw, ch, sw, sh, ancho, alto,
      f: escalaPx,
      cx: lienzo.width / 2,
      cy: lienzo.height / 2 + (escalaPx * (caja.arriba + caja.abajo)) / 2,
      modelo: construir((Math.min(sw, sh) / escalaPx) * DIST * 0.74),
      atlas: crearAtlas(cw, ch),
      prof: new Float32Array(ancho * alto),
      ind: new Int32Array(ancho * alto),
    };
  }

  function dibujar(angulo) {
    const { cols, filas, cw, ch, ancho, alto, f, cx, cy, modelo, atlas, prof, ind } = v;
    const { total, pos, nor, mat, pieza } = modelo;
    const c = Math.cos(angulo), s = Math.sin(angulo);
    const isw = 1 / v.sw, ish = 1 / v.sh;

    prof.fill(-100);
    for (let i = 0, j = 0; i < total; i++, j += 3) {
      const px = pos[j], py = pos[j + 1], pz = pos[j + 2];
      const z1 = c * pz - s * px;
      const z2 = SP * py + CP * z1;
      const k = f / (DIST - z2);
      const X = ((cx + (c * px + s * pz) * k) * isw) | 0;
      const Y = ((cy - (CP * py - SP * z1) * k) * ish) | 0;
      if (X < 0 || Y < 0 || X >= ancho || Y >= alto) continue;
      const o = Y * ancho + X;
      if (z2 > prof[o]) {
        prof[o] = z2;
        ind[o] = i;
      }
    }

    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    const zonas = [0, 1, ancho, ancho + 1, 2 * ancho, 2 * ancho + 1];

    for (let fila = 0; fila < filas; fila++) {
      for (let col = 0; col < cols; col++) {
        const o = fila * 3 * ancho + col * 2;
        let cerca = -100, frente = -1;
        for (let b = 0; b < 6; b++) {
          const z = prof[o + zonas[b]];
          if (z > cerca) {
            cerca = z;
            frente = ind[o + zonas[b]];
          }
        }
        if (frente < 0) continue;

        // La forma del carácter la dan las zonas que ocupa la pieza de delante
        // (cada pétalo es una pieza): así se dibuja el contorno de cada uno
        const actual = pieza[frente];
        let mascara = 0;
        for (let b = 0; b < 6; b++) {
          const z = prof[o + zonas[b]];
          if (z > -100 && pieza[ind[o + zonas[b]]] === actual) mascara |= 1 << b;
        }
        // También es contorno si la celda de al lado o de abajo es otra pieza
        let contorno = mascara !== 63;
        if (!contorno && col + 1 < cols && fila + 1 < filas) {
          for (const vecina of [o + 2, o + 3 * ancho]) {
            if (prof[vecina] === -100 || (pieza[ind[vecina]] !== actual && prof[vecina] < cerca - 0.01)) {
              contorno = true;
            }
          }
        }

        const j = frente * 3;
        const nx = nor[j], ny = nor[j + 1], nz = nor[j + 2];
        const nz1 = c * nz - s * nx;
        let rx = c * nx + s * nz;
        let ry = CP * ny - SP * nz1;
        let rz = SP * ny + CP * nz1;
        let reves = 1;
        if (rz < 0) {
          rx = -rx;
          ry = -ry;
          rz = -rz;
          reves = 0.88;
        }
        const difusa = Math.max(0, rx * LUZ[0] + ry * LUZ[1] + rz * LUZ[2]);
        // Lo lejano se oscurece; en las flores mucho más, para que destaquen las de delante
        const cercania = Math.min(1, Math.max(0, (cerca + 0.45) / 1.5));
        let luz = (0.34 + 0.56 * difusa + 0.12 * rz) * reves;
        let material = mat[frente];
        if (contorno) {
          // Contorno claro y nítido sobre un relleno algo más suave
          luz = 0.55 + 0.45 * luz;
          if (material <= NERVIO) material = CLARO;
        } else {
          luz *= 0.94;
        }
        luz = Math.min(0.999, luz * (material <= MOTA ? 0.52 + 0.48 * cercania : 0.82 + 0.18 * cercania));

        const rampa = material === PAPEL ? COLUMNA_TRAMA : COLUMNA_RAMPA;
        const columna = mascara === 63 ? rampa[(luz * rampa.length) | 0] : COLUMNA_FORMA[mascara];
        const tono = material * NIVELES + ((luz * NIVELES) | 0);
        ctx.drawImage(atlas, columna * cw, tono * ch, cw, ch, col * cw, fila * ch, cw, ch);
      }
    }
  }

  /* ---------- Animación ---------- */

  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
  let cuadro = 0, angulo = 0, anterior = 0;

  function animar(t) {
    cuadro = requestAnimationFrame(animar);
    const transcurrido = t - anterior;
    if (anterior && transcurrido < 30) return; // unos 30 fotogramas por segundo bastan
    // En pausa mientras se pide el código o se ve una foto
    if (document.body.classList.contains('bloqueado') || document.querySelector('dialog[open]')) return;
    if (anterior) angulo += (Math.min(transcurrido, 100) / VUELTA_MS) * 2 * Math.PI;
    anterior = t;
    dibujar(angulo);
  }

  function arrancar() {
    cancelAnimationFrame(cuadro);
    anterior = 0;
    if (sinMovimiento.matches) angulo = 0; // ramo quieto, con el lazo de frente
    dibujar(angulo);
    if (!sinMovimiento.matches) cuadro = requestAnimationFrame(animar);
  }

  const medidas = () => `${escena.clientWidth}x${escena.clientHeight}`;
  let espera = 0, tamano = medidas();
  preparar();
  arrancar();

  // Al cambiar el tamaño de la ventana se vuelve a calcular la rejilla
  new ResizeObserver(() => {
    if (medidas() === tamano) return;
    tamano = medidas();
    clearTimeout(espera);
    espera = setTimeout(() => {
      preparar();
      arrancar();
    }, 200);
  }).observe(escena);

  sinMovimiento.addEventListener('change', arrancar);
})();

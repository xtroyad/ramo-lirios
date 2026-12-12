/* Carrusel de fotos y visor con zoom */
(() => {
  'use strict';

  const pista = document.querySelector('.pista');
  const miniaturas = [...pista.querySelectorAll('.miniatura')];
  const visor = document.querySelector('.visor');
  const marco = visor.querySelector('.marco');
  const foto = marco.querySelector('img');
  const MAXIMO = 4;

  let actual = 0;
  const vuelta = (i) => (i + miniaturas.length) % miniaturas.length;

  /* ---------- Carrusel ---------- */

  function mostrar(i) {
    actual = vuelta(i);
    miniaturas[actual].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }

  document.querySelectorAll('.flecha').forEach((boton) => {
    boton.addEventListener('click', () => mostrar(actual + Number(boton.dataset.paso)));
  });

  // Al deslizar con el dedo, la foto centrada pasa a ser la actual
  pista.addEventListener('scroll', () => {
    actual = vuelta(Math.round(pista.scrollLeft / pista.clientWidth));
  }, { passive: true });

  miniaturas.forEach((boton, i) => boton.addEventListener('click', () => abrir(i)));

  /* ---------- Visor ---------- */

  let escala = 1, x = 0, y = 0;

  function pintar() {
    // Que la foto no se pueda arrastrar fuera de la pantalla
    const maxX = Math.max(0, (foto.clientWidth * escala - marco.clientWidth) / 2);
    const maxY = Math.max(0, (foto.clientHeight * escala - marco.clientHeight) / 2);
    x = Math.min(maxX, Math.max(-maxX, x));
    y = Math.min(maxY, Math.max(-maxY, y));
    foto.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
    marco.classList.toggle('ampliada', escala > 1);
  }

  // Cambia el tamaño manteniendo quieto el punto (px, py) de la pantalla
  function ampliar(nueva, px, py) {
    const caja = marco.getBoundingClientRect();
    const dx = px === undefined ? 0 : px - caja.left - caja.width / 2;
    const dy = py === undefined ? 0 : py - caja.top - caja.height / 2;
    const final = Math.min(MAXIMO, Math.max(1, nueva));
    x = dx - ((dx - x) * final) / escala;
    y = dy - ((dy - y) * final) / escala;
    escala = final;
    pintar();
  }

  function cargar(i) {
    actual = vuelta(i);
    const origen = miniaturas[actual].querySelector('img');
    foto.src = origen.src;
    foto.alt = origen.alt;
    escala = 1;
    x = y = 0;
    pintar();
  }

  function abrir(i) {
    visor.showModal();
    cargar(i);
  }

  const acciones = {
    anterior: () => cargar(actual - 1),
    siguiente: () => cargar(actual + 1),
    acercar: () => ampliar(escala * 1.5),
    alejar: () => ampliar(escala / 1.5),
    cerrar: () => visor.close(),
  };
  visor.querySelector('.controles').addEventListener('click', (e) => {
    const boton = e.target.closest('button');
    if (boton) acciones[boton.dataset.accion]();
  });

  visor.addEventListener('close', () => mostrar(actual));
  visor.addEventListener('keydown', (e) => {
    const teclas = { ArrowLeft: 'anterior', ArrowRight: 'siguiente', '+': 'acercar', '-': 'alejar' };
    if (teclas[e.key]) {
      e.preventDefault();
      acciones[teclas[e.key]]();
    }
  });

  marco.addEventListener('wheel', (e) => {
    e.preventDefault();
    ampliar(escala * Math.exp(-e.deltaY * 0.002), e.clientX, e.clientY);
  }, { passive: false });

  /* Ratón y dedos: tocar amplía o reduce, arrastrar mueve, pellizcar cambia el tamaño */
  const punteros = new Map();
  let recorrido = 0;

  const separacion = () => {
    const [a, b] = [...punteros.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  };

  marco.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (punteros.size === 0) recorrido = 0;
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY, enFoto: e.target === foto });
    marco.setPointerCapture(e.pointerId);
  });

  marco.addEventListener('pointermove', (e) => {
    const p = punteros.get(e.pointerId);
    if (!p) return;
    const antes = punteros.size === 2 ? separacion() : null;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    recorrido += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX;
    p.y = e.clientY;
    if (antes) {
      const ahora = separacion();
      recorrido += 100; // un pellizco nunca cuenta como toque
      if (antes.d > 0) ampliar(escala * (ahora.d / antes.d), ahora.cx, ahora.cy);
    } else if (escala > 1) {
      x += dx;
      y += dy;
      pintar();
    }
  });

  const soltar = (e) => {
    const p = punteros.get(e.pointerId);
    if (!p) return;
    punteros.delete(e.pointerId);
    if (e.type === 'pointercancel' || punteros.size > 0 || recorrido > 8) return;
    if (!p.enFoto) visor.close(); // tocar fuera de la foto cierra el visor
    else ampliar(escala > 1 ? 1 : 2.5, e.clientX, e.clientY);
  };
  marco.addEventListener('pointerup', soltar);
  marco.addEventListener('pointercancel', soltar);
})();

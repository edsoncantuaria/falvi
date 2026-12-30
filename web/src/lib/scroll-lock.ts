let holders = 0;

/** Trava o scroll do body enquanto houver modal aberto; devolve a função que solta a sua trava. */
export function lockScroll(): () => void {
  holders += 1;
  document.body.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders === 0) document.body.style.overflow = '';
  };
}

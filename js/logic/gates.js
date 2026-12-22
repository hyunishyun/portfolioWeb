export const single = (values, at) => values.map((v) => v > at);

export function hysteresis(values, on, off) {
  let state = false;
  return values.map((v) => {
    if (!state && v >= on) state = true;
    else if (state && v <= off) state = false;
    return state;
  });
}

export const switches = (states) => states.reduce((n, s, i) => n + (i > 0 && s !== states[i - 1] ? 1 : 0), 0);

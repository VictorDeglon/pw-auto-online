// Prints for the shops and the luggage: logos on bags, price signs, labels, badges. See prints.mjs.
export default ({ add, T, R, C, LN, PG, photo, grad, bars, lines, hash, UB, QS, GO, PA, HV, BK, SE, g }) => {
  const logo = (i, w, h, bg, fg, name, sub, f) => add('sh_logo' + i, w, h, () => { R(0, 0, w, h, bg); T(name, w / 2, h * 0.44, 17, f, fg, 'center', 'bold', w - 8); T(sub, w / 2, h * 0.76, 7, f, fg, 'center', 'normal', w - 10); });
  logo(0, 84, 56, '#b88f60', '#2a2018', 'Paper & Tide', 'BOOKS · CARDS · MAPS', PA); logo(1, 84, 56, '#ffffff', '#17181a', 'LUMEN', 'SAN DIEGO', GO); logo(2, 84, 56, '#fbf4e6', '#8d2f45', 'Fig & Rose', 'sweets since 1961', BK);
  add('sh_stick', 56, 56, () => { R(0, 0, 56, 56, '#f3c64a'); C(28, 26, 17, '#e2583a'); R(0, 34, 56, 22, '#1d6f86'); for (let i = 0; i < 3; i++) LN([[0, 37 + i * 5], [14, 34 + i * 5], [28, 39 + i * 5], [42, 34 + i * 5], [56, 38 + i * 5]], '#fff', 1.6); T('ALOHA', 28, 49, 11, HV, '#fff', 'center'); g().strokeStyle = '#fff'; g().lineWidth = 4; g().strokeRect(1, 1, 54, 54); });
  add('sh_duty', 88, 88, () => { R(0, 0, 88, 88, '#c4202c'); R(5, 5, 78, 78, '#fff'); R(8, 8, 72, 72, '#c4202c'); T('DUTY', 44, 28, 23, HV, '#fff', 'center'); T('FREE', 44, 50, 23, HV, '#ffd35a', 'center'); T('do not open until', 44, 66, 6.5, HV, '#fff', 'center'); T('your final destination', 44, 74, 6.5, HV, '#fff', 'center'); });
};

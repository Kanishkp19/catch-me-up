import { makePerson } from "./person.js";
import { makeLumi } from "./lumi.js";

const LOOKS = {
  maya: { skin: 0xc98d63, hair: 0x2e1a17, style: "bun", top: 0xe4572e, collar: 0xf4a259, legs: 0x274060, shoes: 0xfdf6ec },
  ben: { skin: 0xf0c6a0, hair: 0x7a4a2a, style: "short", glasses: true, top: 0x2f8f83, collar: 0x256f66, legs: 0x4a4e69, shoes: 0x2b2d42 },
  leo: { skin: 0x8a5a3c, hair: 0x1f1512, style: "curls", top: 0xf2c14e, collar: 0xe0a526, legs: 0x3d5a80, shoes: 0xe63946 },
  asha: { skin: 0xa8693f, hair: 0x18110f, style: "braid", top: 0x7b4fb5, collar: 0x9d79cf, legs: 0x2d3142, shoes: 0xf4f1de },
};

/** Makes the whole cast. */
export function makeCast(world) {
  const cast = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, makePerson(look)]));
  cast.lumi = makeLumi();
  Object.values(cast).forEach((c) => {
    c.root.visible = false;
    world.add(c.root);
  });
  return cast;
}

const TOPS = [0xe76f51, 0x2a9d8f, 0xe9c46a, 0x7b4fb5, 0x4895ef];
const SKINS = [0xf0c6a0, 0x8a5a3c, 0xc98d63, 0xe8b48c, 0xa8693f];
const HAIRS = ["short", "bun", "curls", "braid"];

/** Makes one person in a crowd. */
export const makeExtra = (i) =>
  makePerson({ skin: SKINS[(i * 2) % 5], hair: [0x2e1a17, 0x7a4a2a, 0x18110f][i % 3], style: HAIRS[i % 4], glasses: i % 5 === 3, top: TOPS[i % 5], legs: 0x2f3e5c, shoes: 0xf4f1de });

/** Places a character. */
export function place(who, x, y, z, turn = 0) {
  who.root.visible = true;
  who.root.position.set(x, y, z);
  who.root.rotation.set(0, turn, 0);
}


import { Converter } from "opencc-js/t2cn";

const convert = Converter({ from: "hk", to: "cn" });

export function placeText(value) {
  return convert(value.normalize("NFKC"));
}

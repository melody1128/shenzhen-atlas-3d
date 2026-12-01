export function normalizeHousingName(name) {
  const digits = "〇一二三四五六七八九";
  return name.normalize("NFKC").replace(/[()\s·-]/g, "")
    .replace(/第(?=[0-9一二三四五六七八九十]+期)/g, "")
    .replace(/([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九])(?=期|区)/g, (number) => {
      if (!number.includes("十")) return String(digits.indexOf(number));
      const [tens, units] = number.split("十");
      return String((tens ? digits.indexOf(tens) : 1) * 10 + (units ? digits.indexOf(units) : 0));
    });
}

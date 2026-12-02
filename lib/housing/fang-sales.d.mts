import type { EstateSale } from "../../data/estate-sales";

type FangEstate = { id: string; title: string; area?: string };
export function findFangEstate(html: string, name: string, districtId: string, street?: string, city?: "sz" | "gz"): FangEstate | undefined;
export function readFangSale(html: string, estate: FangEstate, city?: "sz" | "gz", today?: string): EstateSale | undefined;
export function readFangDesktopSale(html: string, estate: FangEstate, today?: string): EstateSale | undefined;

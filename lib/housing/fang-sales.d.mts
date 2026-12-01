import type { EstateSale } from "../../data/estate-sales";

type FangEstate = { id: string; title: string; area?: string };
export function findFangEstate(html: string, name: string, districtId: string, street?: string): FangEstate | undefined;
export function readFangSale(html: string, estate: FangEstate): EstateSale | undefined;
export function serveFangSale(request: Request): Promise<Response>;

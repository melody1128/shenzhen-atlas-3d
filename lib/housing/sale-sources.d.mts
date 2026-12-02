import type { EstateSale } from "../../data/estate-sales";

export function centalineLookupUrl(name: string, district?: string): URL;
export function openShenzhenLookupUrl(name: string): URL;
export function readCentalineSale(html: string, name: string, district: string, street?: string, today?: string, city?: "sz" | "dg"): EstateSale | undefined;
export function readOpenShenzhenSale(html: string, name: string, district: string, street?: string, today?: string): EstateSale | undefined;

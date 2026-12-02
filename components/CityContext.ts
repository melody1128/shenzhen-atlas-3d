"use client";

import { createContext, useContext } from "react";
import { CITIES, type AtlasCity } from "@/data/cities";

export const CityContext = createContext<AtlasCity>(CITIES.sz);
export const useCity = () => useContext(CityContext);

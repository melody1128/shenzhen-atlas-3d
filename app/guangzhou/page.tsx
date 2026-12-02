import type { Metadata } from "next";
import AtlasApp from "@/components/AtlasApp";

export const metadata: Metadata = {
  title: "广州城市图鉴 3D · Guangzhou Atlas",
  description: "浏览广州真实 3D 地图、行政区划、地铁线路、城市地标及近半年公开住宅成交。",
};

export default function GuangzhouPage() {
  return <AtlasApp cityId="gz" />;
}

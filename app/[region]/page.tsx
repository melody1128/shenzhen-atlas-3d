import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AtlasApp from "@/components/AtlasApp";
import { CITIES } from "@/data/cities";

const regions = Object.values(CITIES).filter(({ id }) => id !== "sz" && id !== "gz");

type RouteProps = { params: Promise<{ region: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return regions.map(({ path }) => ({ region: path.slice(1) }));
}

async function getCity({ params }: RouteProps) {
  const { region } = await params;
  return regions.find(({ path }) => path === `/${region}`) ?? notFound();
}

export async function generateMetadata(props: RouteProps): Promise<Metadata> {
  const city = await getCity(props);
  return {
    title: `${city.name}城市图鉴 3D`,
    description: `浏览${city.name}的 3D 地图、区划、轨道线路、地标和近半年公开成交。`,
  };
}

export default async function RegionPage(props: RouteProps) {
  const city = await getCity(props);
  return <AtlasApp cityId={city.id} />;
}

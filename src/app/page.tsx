import { HomeLanding } from "@/components/HomeLanding";
import { isModelKeySet } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <HomeLanding modelKeySet={isModelKeySet()} />;
}

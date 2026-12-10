import type { Metadata } from "next";
import { NutritionGuide } from "@/components/store/NutritionGuide";

export const metadata: Metadata = {
  title: "Nutrition & protein",
  description: "Calories, protein, carbs and fat for every Hungry Bar pizza, sub, sandwich, juice and mojito, plus high-protein picks.",
};

export default function NutritionPage() {
  return <NutritionGuide />;
}

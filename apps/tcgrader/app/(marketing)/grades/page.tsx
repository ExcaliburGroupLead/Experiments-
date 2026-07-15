import type { Metadata } from "next";
import GradesGalleryClient from "./GradesGalleryClient";

export const metadata: Metadata = {
  title: "Graded Cards Gallery - AI Graded Pokemon & Trading Cards",
  description:
    "Browse all AI-graded trading cards and filter by game, grade, set, and more.",
};

export default function GradesGalleryPage() {
  return <GradesGalleryClient />;
}

import type { Metadata } from "next";
import MyProjects from "./view";
export const metadata: Metadata = { title: "پروژه‌های من | کارینو", robots: { index: false, follow: false } };
export default function MyProjectsPage(){return <MyProjects/>;}

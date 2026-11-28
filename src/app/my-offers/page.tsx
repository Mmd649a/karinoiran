import type { Metadata } from "next";
import MyOffers from "./view";
export const metadata: Metadata = { title: "پیشنهادهای من | کارینو", robots: { index: false, follow: false } };
export default function MyOffersPage() { return <MyOffers />; }

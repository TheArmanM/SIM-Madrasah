import { redirect } from "next/navigation";

// Rute lama dipertahankan sebagai pengalihan ke konsol operator.
export default function AdminPlatformRedirectPage() {
  redirect("/operator");
}

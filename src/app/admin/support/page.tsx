import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AdminSupport from "./ui";
export const metadata={title:"رسیدگی به درخواست‌ها | مدیریت کارینو",robots:{index:false,follow:false}};
export default async function AdminSupportPage(){const user=await currentUser();if(!user)redirect("/account?mode=login&next=%2Fadmin%2Fsupport");if(user.role!=="ADMIN")redirect("/");return <AdminSupport/>}
